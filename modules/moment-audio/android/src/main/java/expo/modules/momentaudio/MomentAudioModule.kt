package expo.modules.momentaudio

import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder

class MomentAudioModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MomentAudio")

    // Decodes any platform-supported audio file (ADTS .aac, .m4a, ...) to a 16-bit mono PCM WAV.
    // Streams through a small buffer: memory use is independent of file length.
    AsyncFunction("decodeToWavAsync") { inputPath: String, outputPath: String, targetRate: Int ->
      try {
        decode(inputPath.removePrefix("file://"), outputPath.removePrefix("file://"), targetRate)
      } catch (e: CodedException) {
        throw e
      } catch (e: Exception) {
        File(outputPath.removePrefix("file://")).delete()
        throw CodedException("DECODE_FAILED", e.message ?: e.javaClass.simpleName, e)
      }
    }
  }

  private fun decode(input: String, output: String, targetRate: Int): Map<String, Any> {
    val extractor = MediaExtractor()
    extractor.setDataSource(input)
    var track = -1
    var format: MediaFormat? = null
    for (i in 0 until extractor.trackCount) {
      val f = extractor.getTrackFormat(i)
      if (f.getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true) { track = i; format = f; break }
    }
    if (track < 0 || format == null) { extractor.release(); throw CodedException("NO_AUDIO_TRACK", "No audio track", null) }
    extractor.selectTrack(track)
    val codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
    codec.configure(format, null, null, 0)
    codec.start()

    var srcRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
    var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
    val out = RandomAccessFile(output, "rw")
    out.setLength(0)
    out.write(ByteArray(44)) // WAV header placeholder
    var written = 0L
    // Linear-interpolation resampler state (mono float).
    var prev = 0f
    var pos = 0.0 // fractional read position relative to the current block start
    var haveNext = false

    val info = MediaCodec.BufferInfo()
    var inputDone = false
    var outputDone = false
    val buf = ByteBuffer.allocate(1 shl 16).order(ByteOrder.LITTLE_ENDIAN)

    fun emit(s: Float) {
      val v = (s.coerceIn(-1f, 1f) * 32767f).toInt()
      if (buf.remaining() < 2) { out.write(buf.array(), 0, buf.position()); written += buf.position(); buf.clear() }
      buf.putShort(v.toShort())
    }

    try {
      while (!outputDone) {
        if (!inputDone) {
          val ii = codec.dequeueInputBuffer(10_000)
          if (ii >= 0) {
            val n = extractor.readSampleData(codec.getInputBuffer(ii)!!, 0)
            if (n < 0) {
              codec.queueInputBuffer(ii, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              inputDone = true
            } else {
              codec.queueInputBuffer(ii, 0, n, extractor.sampleTime, 0)
              extractor.advance()
            }
          }
        }
        val oi = codec.dequeueOutputBuffer(info, 10_000)
        if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          val nf = codec.outputFormat
          srcRate = nf.getInteger(MediaFormat.KEY_SAMPLE_RATE)
          channels = nf.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        } else if (oi >= 0) {
          val ob = codec.getOutputBuffer(oi)!!.order(ByteOrder.LITTLE_ENDIAN)
          ob.position(info.offset); ob.limit(info.offset + info.size)
          val shorts = ob.asShortBuffer()
          val frames = shorts.remaining() / channels
          val step = srcRate.toDouble() / targetRate
          val mono = FloatArray(frames)
          for (f in 0 until frames) {
            var sum = 0f
            for (c in 0 until channels) sum += shorts.get() / 32768f
            mono[f] = sum / channels
          }
          // Resample: output sample k sits at source position pos (index into [prev, mono...]).
          while (true) {
            val i0 = Math.floor(pos).toInt() // 0 refers to prev, i+1 refers to mono[i]
            if (i0 + 1 > frames) break
            val a = if (i0 == 0) prev else mono[i0 - 1]
            val b = mono[i0]
            val frac = (pos - i0).toFloat()
            emit(a + (b - a) * frac)
            pos += step
          }
          if (frames > 0) { pos -= frames; prev = mono[frames - 1]; haveNext = true }
          codec.releaseOutputBuffer(oi, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
        }
      }
      if (buf.position() > 0) { out.write(buf.array(), 0, buf.position()); written += buf.position() }
      // Real WAV header.
      val h = ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
      h.put("RIFF".toByteArray()).putInt((36 + written).toInt()).put("WAVE".toByteArray())
      h.put("fmt ".toByteArray()).putInt(16).putShort(1).putShort(1).putInt(targetRate)
      h.putInt(targetRate * 2).putShort(2).putShort(16)
      h.put("data".toByteArray()).putInt(written.toInt())
      out.seek(0); out.write(h.array())
    } finally {
      out.close()
      try { codec.stop() } catch (_: Exception) {}
      codec.release()
      extractor.release()
    }
    if (!haveNext || written == 0L) throw CodedException("EMPTY_AUDIO", "Decoded audio is empty", null)
    return mapOf("durationMs" to (written / 2 * 1000 / targetRate).toDouble())
  }
}
