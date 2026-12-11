import { TabHeader } from '@/features/shell';
import { t } from '@/i18n';
import { Placeholder } from '@/ui';
import { Screen } from '@/ui/Screen';

export default function MemoryTab() {
  return (
    <Screen header={<TabHeader title={t.tabs.memory} />}>
      <Placeholder title={t.tabs.memory} message={t.placeholder.memory} />
    </Screen>
  );
}
