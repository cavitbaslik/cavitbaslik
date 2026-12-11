import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { t } from '@/i18n';
import { useNow } from '@/lib/useNow';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

import { applyPicked, pickerValue, type MeetingFormError } from './form';

type Props = {
  date: string;
  time: string;
  error?: MeetingFormError;
  onChange: (v: { date: string; time: string }) => void;
};

/** Text inputs (still typeable) plus a system picker button next to each. No Google services. */
export function DateTimeFields({ date, time, error, onChange }: Props) {
  const th = useTheme();
  const now = useNow();
  const [iosKind, setIosKind] = useState<'date' | 'time' | null>(null);

  const handle = (kind: 'date' | 'time') => (e: DateTimePickerEvent, picked?: Date) => {
    if (Platform.OS !== 'ios') setIosKind(null);
    if (e.type === 'set' && picked) onChange(applyPicked(kind, picked, { date, time }));
  };

  const open = (kind: 'date' | 'time') => {
    const value = pickerValue(date, time, now);
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value, mode: kind, is24Hour: true, onChange: handle(kind) });
    } else {
      setIosKind((k) => (k === kind ? null : kind));
    }
  };

  const field = (kind: 'date' | 'time') => {
    const isDate = kind === 'date';
    const err = isDate
      ? error === 'dateInvalid' || error === 'dateNeeded'
        ? t.meetings.errors[error]
        : undefined
      : error === 'timeInvalid'
        ? t.meetings.errors.timeInvalid
        : undefined;
    const pickLabel = isDate ? t.meetings.form.pickDate : t.meetings.form.pickTime;
    return (
      <View style={{ flex: isDate ? 3 : 2, flexDirection: 'row', alignItems: 'flex-end', gap: 4 }}>
        <View style={{ flex: 1 }}>
          <TextField
            label={isDate ? t.meetings.form.date : t.meetings.form.time}
            value={isDate ? date : time}
            onChangeText={(x) => onChange(isDate ? { date: x, time } : { date, time: x })}
            keyboardType="numbers-and-punctuation"
            placeholder={isDate ? 'GG.AA.YYYY' : 'SS:DD'}
            error={err}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={pickLabel}
          onPress={() => open(kind)}
          style={{
            width: th.touch.comfortable,
            height: th.touch.comfortable,
            borderRadius: th.radius.md,
            backgroundColor: th.colors.surfaceAlt,
            borderWidth: 1,
            borderColor: th.colors.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: 20 }}>{isDate ? '📅' : '🕒'}</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={{ gap: th.space.sm }}>
      <View style={{ flexDirection: 'row', gap: th.space.md }}>
        {field('date')}
        {field('time')}
      </View>
      {Platform.OS === 'ios' && iosKind ? (
        <DateTimePicker
          value={pickerValue(date, time, now)}
          mode={iosKind}
          is24Hour
          display={iosKind === 'date' ? 'inline' : 'spinner'}
          onChange={handle(iosKind)}
        />
      ) : null}
    </View>
  );
}
