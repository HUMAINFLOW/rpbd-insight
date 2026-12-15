/** Daten (Spez. §5.1): Import mit Vorschau, Erfassung/Bearbeitung als Entwurf, Vergleichsgruppen, Projektdatei, Aggregatdaten. */
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { Tabs } from '../components/ui';
import { useApp, type DataTab } from '../context';
import { DataAggregate } from './DataAggregate';
import { DataEdit, DataGroups } from './DataEdit';
import { DataImport } from './DataImport';
import { DataProject } from './DataProject';

export function Data(): JSX.Element {
  const { tr, ws, dataTab, go } = useApp();
  const tabs: { id: DataTab; label: string }[] =
    ws.mode === 'aggregate'
      ? [
          { id: 'aggregate', label: tr.t('data.tab.aggregate') },
          { id: 'project', label: tr.t('data.tab.project') }
        ]
      : [
          { id: 'import', label: tr.t('data.tab.import') },
          { id: 'edit', label: tr.t('data.tab.edit') },
          { id: 'groups', label: tr.t('data.tab.groups') },
          { id: 'project', label: tr.t('data.tab.project') }
        ];
  const active = tabs.some((t) => t.id === dataTab) ? dataTab : tabs[0]!.id;
  useEffect(() => {
    if (active !== dataTab) go('data', active);
  }, [active, dataTab]);
  return (
    <div class="page data">
      <div class="page-head">
        <h1 tabIndex={-1}>{tr.t('data.title')}</h1>
        <p class="lead">{ws.mode === 'aggregate' ? tr.t('data.leadAggregate') : tr.t('data.lead')}</p>
      </div>
      <Tabs label={tr.t('data.tabsLabel')} tabs={tabs} active={active} onSelect={(id) => go('data', id)} idPrefix="data" />
      <div class="tabpanel" role="tabpanel" id="data-panel" aria-labelledby={`data-tab-${active}`}>
        {active === 'import' && <DataImport />}
        {active === 'edit' && <DataEdit />}
        {active === 'groups' && <DataGroups />}
        {active === 'project' && <DataProject />}
        {active === 'aggregate' && <DataAggregate />}
      </div>
    </div>
  );
}
