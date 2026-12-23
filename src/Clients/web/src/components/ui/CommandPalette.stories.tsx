import preview from '../../../.storybook/preview';
import { CommandPalette, type CommandItem } from './CommandPalette';

const items: CommandItem[] = [
  { id: 'home', label: 'Home', hint: '/', group: 'Pages', keywords: ['home'], run: () => undefined },
  { id: 'catalog', label: 'Catalog', hint: '/catalog', group: 'Pages', keywords: ['catalog'], run: () => undefined },
  { id: 'cart', label: 'Cart', hint: '/cart', group: 'Pages', keywords: ['cart'], run: () => undefined }
];

const meta = preview.meta({
  title: 'UI/CommandPalette',
  parameters: { layout: 'fullscreen' }
});

export const Default = meta.story({
  render: () => (
    <CommandPalette
      open
      items={items}
      label="Quick navigation"
      placeholder="Type a page or action…"
      empty="No page or action matches that text."
      closeLabel="Close quick navigation"
      groupLabel="Pages"
      onClose={() => undefined}
    />
  )
});

export const Empty = meta.story({
  render: () => (
    <CommandPalette
      open
      items={[]}
      label="Quick navigation"
      placeholder="Type a page or action…"
      empty="No page or action matches that text."
      closeLabel="Close quick navigation"
      groupLabel="Pages"
      onClose={() => undefined}
    />
  )
});
