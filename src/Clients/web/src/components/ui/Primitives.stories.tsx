import preview from '../../../.storybook/preview';
import { CurrencySwitcher } from './CurrencySwitcher';
import { DataGrid, type DataGridColumn } from './DataGrid';
import { FocusField } from './FocusField';
import { GlassPanel } from './GlassPanel';
import { GlowButton } from './GlowButton';
import { HaloBadge } from './HaloBadge';
import { KpiCard } from './KpiCard';
import { ProvenanceBadge } from './ProvenanceBadge';
import { Sparkline } from './Sparkline';
import { StepProgress } from './StepProgress';
import { StepUpDialog } from './StepUpDialog';
import { TextPromptDialog } from './TextPromptDialog';
import { UploadDropzone } from './UploadDropzone';

const meta = preview.meta({
  title: 'UI/Primitives',
  parameters: { layout: 'centered' }
});

export const Buttons = meta.story({
  render: () => (
    <div className="ui-row">
      <GlowButton>Reserve inspection</GlowButton>
      <GlowButton variant="outline">View details</GlowButton>
    </div>
  )
});

export const Badges = meta.story({
  render: () => (
    <div className="chip-row">
      <HaloBadge>Reference price</HaloBadge>
      <HaloBadge glyph={false}>Confirmed spec</HaloBadge>
      <ProvenanceBadge status="Verified" source="Workshop" />
      <ProvenanceBadge status="Pending" compact />
    </div>
  )
});

export const Surface = meta.story({
  render: () => (
    <GlassPanel>
      <p>Frosted glass surface built from theme tokens.</p>
    </GlassPanel>
  )
});

export const Steps = meta.story({
  render: () => (
    <StepProgress label="Checkout progress" steps={['Review', 'Payment', 'Confirm']} current={1} />
  )
});

export const KpiTiles = meta.story({
  render: () => (
    <div className="admin-kpi-grid">
      <KpiCard label="Leads this week" value="12" trend={[1, 4, 2, 5]} trendLabel="Leads per week" />
      <KpiCard label="Orders in progress" value="3" sub="Updated from live endpoints" />
      <KpiCard label="Reserved data" value="—" sub="Permission required" muted />
    </div>
  )
});

export const SparklineStates = meta.story({
  render: () => (
    <div className="ui-row">
      <Sparkline values={[2, 5, 3, 7, 6]} label="Weekly activity" />
      <Sparkline values={[]} label="No activity recorded" />
    </div>
  )
});

interface GridRow {
  name: string;
  count: number;
}

const gridRows: GridRow[] = [
  { name: 'Reference', count: 4 },
  { name: 'Pending', count: 2 }
];

const gridColumns: DataGridColumn<GridRow>[] = [
  { key: 'name', header: 'Status', cell: (row) => row.name, sortValue: (row) => row.name },
  { key: 'count', header: 'Listings', cell: (row) => row.count, sortValue: (row) => row.count, align: 'end' }
];

export const SortableGrid = meta.story({
  render: () => (
    <DataGrid
      rows={gridRows}
      columns={gridColumns}
      rowKey={(row) => row.name}
      caption="Listings by status"
      captionVisible
      initialSort={{ key: 'count', direction: 'desc' }}
    />
  )
});

const emptyGridRows: GridRow[] = [];

export const EmptyGrid = meta.story({
  render: () => (
    <DataGrid
      rows={emptyGridRows}
      columns={gridColumns}
      rowKey={(row) => row.name}
      caption="Listings by status"
      captionVisible
      empty="No listings match this filter."
    />
  )
});

export const ConfirmDialog = meta.story({
  render: () => (
    <StepUpDialog
      open
      title="Confirm finance"
      description="This is a UI confirmation gate; no server-side step-up authentication is performed."
      detail="Quotation Q-1042 · bank transfer reference recorded"
      confirmLabel="Confirm"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />
  )
});

export const TextPrompt = meta.story({
  render: () => (
    <TextPromptDialog
      open
      title="Record lost reason"
      label="Lost reason"
      confirmLabel="Mark lost"
      initialValue="Customer postponed delivery"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />
  )
});

export const FieldsAndPickers = meta.story({
  render: () => (
    <div className="ui-row">
      <FocusField label="Search vehicles" placeholder="BMW M5" type="search" />
      <CurrencySwitcher />
      <UploadDropzone file={null} onFile={() => undefined} label="Attach a document" />
    </div>
  )
});
