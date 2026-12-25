import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import preview from '../../../.storybook/preview';
import { useI18n } from '../../i18n/useI18n';
import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { Dialog } from './Dialog';
import { Input } from './Input';
import { Select } from './Select';
import { Textarea } from './Textarea';
import type { ControlState } from './controlState';

const meta = preview.meta({
  title: 'UI/FormControls',
  parameters: { layout: 'padded' }
});

const storyStack: CSSProperties = {
  display: 'grid',
  gap: 16,
  width: 'min(720px, 100%)',
  minWidth: 0
};

const buttonLabels = {
  loading: 'Saving…',
  success: 'Saved',
  error: 'Save failed; try again'
};

const selectOptions = [
  { value: 'bmw', label: 'BMW' },
  { value: 'audi', label: 'Audi' }
];

function CalmScope({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.dataset.experience;
    root.dataset.experience = 'calm';
    return () => {
      if (previous === undefined) delete root.dataset.experience;
      else root.dataset.experience = previous;
    };
  }, []);
  return <>{children}</>;
}

export const ButtonStates = meta.story({
  render: () => (
    <div style={storyStack}>
      <div className="ui-row">
        <Button status="idle">Idle</Button>
        <Button status="loading" labels={buttonLabels}>
          Save
        </Button>
        <Button status="success" labels={buttonLabels}>
          Save
        </Button>
        <Button status="error" labels={buttonLabels}>
          Save
        </Button>
        <Button disabled>Disabled</Button>
      </div>
      <div className="ui-row">
        <Button appearance="classic" status="idle">
          Idle
        </Button>
        <Button appearance="classic" status="loading" labels={buttonLabels}>
          Save
        </Button>
        <Button appearance="classic" status="success" labels={buttonLabels}>
          Save
        </Button>
        <Button appearance="classic" status="error" labels={buttonLabels}>
          Save
        </Button>
        <Button appearance="classic" disabled>
          Disabled
        </Button>
      </div>
    </div>
  )
});

export const InputStates = meta.story({
  render: function InputStatesStory() {
    const { t } = useI18n();
    return (
      <div style={storyStack}>
        <Input id="input-idle" label="Idle" placeholder="Type a value" />
        <Input id="input-loading" label="Loading" loading defaultValue="Checking availability" />
        <Input
          id="input-empty"
          label="Empty"
          state="empty"
          placeholder="No value yet"
          hint="This field has no value yet."
        />
        <Input id="input-error" label="Error" defaultValue="bad@" error="Enter a valid value." />
        <Input id="input-success" label="Success" defaultValue="Verified" success="Value verified." />
        <Input id="input-disabled" label="Disabled" defaultValue="Locked" disabled />
        <Input id="input-required" label="Required" required hint={t('form.required')} />
        <Input
          id="input-icons"
          label="With icons"
          leading={<span aria-hidden="true">◎</span>}
          trailing={<span aria-hidden="true">⌘</span>}
          placeholder="Search"
        />
      </div>
    );
  }
});

export const SelectStates = meta.story({
  render: function SelectStatesStory() {
    const { t } = useI18n();
    return (
      <div style={storyStack}>
        <Select id="select-idle" label="Idle" placeholder="Choose a brand" options={selectOptions} />
        <Select id="select-loading" label="Loading" loading options={selectOptions} defaultValue="bmw" />
        <Select id="select-empty" label="Empty" options={[]} emptyLabel={t('control.select.empty')} />
        <Select
          id="select-error"
          label="Error"
          options={selectOptions}
          defaultValue="bmw"
          error="Choose a different option."
        />
        <Select
          id="select-success"
          label="Success"
          options={selectOptions}
          defaultValue="bmw"
          success="Option confirmed."
        />
        <Select id="select-disabled" label="Disabled" options={selectOptions} defaultValue="bmw" disabled />
      </div>
    );
  }
});

export const TextareaStates = meta.story({
  render: () => (
    <div style={storyStack}>
      <Textarea id="textarea-idle" label="Idle" placeholder="Write a note" />
      <Textarea id="textarea-loading" label="Loading" loading defaultValue="Checking the note" />
      <Textarea
        id="textarea-empty"
        label="Empty"
        state="empty"
        placeholder="No note yet"
        hint="Optional notes are empty."
      />
      <Textarea id="textarea-error" label="Error" defaultValue="Card 4111" error="Sensitive data is not allowed." />
      <Textarea id="textarea-success" label="Success" defaultValue="Safe note" success="Note accepted." />
      <Textarea id="textarea-disabled" label="Disabled" defaultValue="Locked note" disabled />
    </div>
  )
});

export const CheckboxStates = meta.story({
  render: () => (
    <div style={storyStack}>
      <Checkbox id="checkbox-idle" label="Idle checkbox" defaultChecked />
      <Checkbox id="checkbox-loading" label="Loading checkbox" loading defaultChecked />
      <Checkbox
        id="checkbox-empty"
        label="Empty checkbox"
        state="empty"
        hint="Not selected yet."
      />
      <Checkbox id="checkbox-error" label="Error checkbox" error="Accept the terms to continue." />
      <Checkbox id="checkbox-success" label="Success checkbox" defaultChecked success="Accepted." />
      <Checkbox id="checkbox-disabled" label="Disabled checkbox" disabled />
    </div>
  )
});

function DialogPreview({
  state,
  title,
  body,
  status,
  disabled = false
}: {
  state: ControlState;
  title: string;
  body: string;
  status?: string;
  disabled?: boolean;
}) {
  const locked = disabled || state === 'loading';
  return (
    <Dialog
      open
      title={title}
      description="Shared dialog primitive with focus trap, Escape handling and focus restore."
      onClose={() => undefined}
      state={state}
      status={status}
    >
      <p>{body}</p>
      <div className="step-up-actions">
        <button type="button" className="button" disabled={locked}>
          Cancel
        </button>
        <button type="button" className="button button-primary" disabled={locked}>
          Confirm
        </button>
      </div>
    </Dialog>
  );
}

export const DialogIdle = meta.story({
  name: 'Dialog idle',
  render: () => (
    <DialogPreview state="idle" title="Confirm action" body="Review the request before continuing." />
  )
});

export const DialogLoading = meta.story({
  name: 'Dialog loading',
  render: function DialogLoadingStory() {
    const { t } = useI18n();
    return (
      <DialogPreview
        state="loading"
        title="Saving changes"
        body="The request is being processed."
        status={t('control.loading')}
      />
    );
  }
});

export const DialogEmpty = meta.story({
  name: 'Dialog empty',
  render: () => (
    <DialogPreview
      state="empty"
      title="No records"
      body="There is nothing to review in this dialog."
      status="No items are available."
    />
  )
});

export const DialogError = meta.story({
  name: 'Dialog error',
  render: () => (
    <DialogPreview
      state="error"
      title="Action failed"
      body="The action could not be completed."
      status="The action failed. Try again."
    />
  )
});

export const DialogSuccess = meta.story({
  name: 'Dialog success',
  render: () => (
    <DialogPreview
      state="success"
      title="Action completed"
      body="The request finished successfully."
      status="Action completed."
    />
  )
});

export const DialogDisabled = meta.story({
  name: 'Dialog disabled',
  render: () => (
    <DialogPreview
      state="disabled"
      title="Action unavailable"
      body="This dialog is locked until the prerequisites are met."
      status="This action is disabled."
      disabled
    />
  )
});

export const DialogHarness = meta.story({
  name: 'Dialog harness',
  render: function DialogHarnessStory() {
    const [open, setOpen] = useState(false);
    const [state, setState] = useState<ControlState>('idle');
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState('');
    const locked = busy || state === 'loading' || state === 'disabled';
    const status =
      state === 'loading'
        ? 'Working…'
        : state === 'error'
          ? 'Action failed.'
          : state === 'success'
            ? 'Action completed.'
            : undefined;

    return (
      <div style={storyStack} data-testid="dialog-harness">
        <button
          type="button"
          className="button"
          data-testid="dialog-trigger"
          onClick={() => {
            setState('idle');
            setBusy(false);
            setResult('');
            setOpen(true);
          }}
        >
          Open dialog
        </button>
        <p data-testid="dialog-result">{result}</p>
        <Dialog
          open={open}
          title="Confirm action"
          description="Choose a state to preview the shared dialog."
          state={state}
          busy={busy}
          status={status}
          onClose={() => {
            setOpen(false);
            setResult('closed');
          }}
        >
          <div className="ui-row">
            <button
              type="button"
              className="button"
              data-testid="dialog-state-idle"
              onClick={() => {
                setState('idle');
                setBusy(false);
              }}
            >
              Idle
            </button>
            <button
              type="button"
              className="button"
              data-testid="dialog-state-loading"
              onClick={() => {
                setState('loading');
                setBusy(true);
              }}
            >
              Loading
            </button>
            <button
              type="button"
              className="button"
              data-testid="dialog-state-error"
              onClick={() => {
                setState('error');
                setBusy(false);
              }}
            >
              Error
            </button>
            <button
              type="button"
              className="button"
              data-testid="dialog-state-success"
              onClick={() => {
                setState('success');
                setBusy(false);
              }}
            >
              Success
            </button>
          </div>
          <div className="step-up-actions">
            <button
              type="button"
              className="button"
              data-testid="dialog-cancel"
              disabled={locked}
              onClick={() => {
                setOpen(false);
                setResult('cancelled');
              }}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-primary"
              data-testid="dialog-confirm"
              disabled={locked}
              onClick={() => {
                setState('success');
                setResult('confirmed');
              }}
            >
              Confirm
            </button>
          </div>
        </Dialog>
      </div>
    );
  }
});

export const CalmLoading = meta.story({
  name: 'Calm loading',
  render: () => (
    <CalmScope>
      <div style={storyStack}>
        <Input id="calm-input-loading" label="Calm loading input" loading defaultValue="Loading" />
        <Button status="loading" labels={buttonLabels}>
          Save
        </Button>
      </div>
    </CalmScope>
  )
});
