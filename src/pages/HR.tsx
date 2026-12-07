import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CalendarClock } from 'lucide-react';
import { useHRAccess } from '@/lib/hr/useHR';
import { ScheduleTab } from '@/components/hr/ScheduleTab';
import { AttendanceTab } from '@/components/hr/AttendanceTab';
import { LeaveTab } from '@/components/hr/LeaveTab';
import { MyPayslips, PayrollTab } from '@/components/hr/PayrollTab';
import { RulesTab } from '@/components/hr/RulesTab';
import { ClockButton } from '@/components/hr/ClockButton';

export default function HR() {
  const { t } = useTranslation();
  const { isManager } = useHRAccess();
  const [params, setParams] = useSearchParams();
  const tabs = isManager ? ['schedule', 'attendance', 'leave', 'payroll', 'rules', 'me'] : ['schedule', 'me', 'leave'];
  const tab = tabs.includes(params.get('tab') ?? '') ? params.get('tab')! : tabs[0];
  return (
    <div className="space-y-5 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <div className="rounded-xl bg-primary/10 p-2.5 text-primary"><CalendarClock className="h-6 w-6" /></div>
        <div className="me-auto"><h1 className="font-display text-2xl font-semibold">{t('hr.title')}</h1><p className="text-sm text-muted-foreground">{t('hr.subtitle')}</p></div>
        <ClockButton />
      </div>
      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v }, { replace: true })}>
        <TabsList className="flex-wrap h-auto">{tabs.map((x) => <TabsTrigger key={x} value={x}>{t(`hr.tabs.${x}`)}</TabsTrigger>)}</TabsList>
        <TabsContent value="schedule"><ScheduleTab /></TabsContent>
        {isManager && <TabsContent value="attendance"><AttendanceTab /></TabsContent>}
        <TabsContent value="leave"><LeaveTab /></TabsContent>
        {isManager && <TabsContent value="payroll"><PayrollTab /></TabsContent>}
        {isManager && <TabsContent value="rules"><RulesTab /></TabsContent>}
        <TabsContent value="me" className="space-y-4"><AttendanceTab mine /><MyPayslips /></TabsContent>
      </Tabs>
    </div>
  );
}
