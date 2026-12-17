import type { ReactNode } from 'react';
import { ServerDataContext, type ServerData } from './serverData';

export function ServerDataProvider({ data, children }: { data: ServerData | null; children: ReactNode }) {
  return <ServerDataContext.Provider value={data}>{children}</ServerDataContext.Provider>;
}
