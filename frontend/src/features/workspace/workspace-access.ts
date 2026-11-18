type WorkspaceTool = 'villages' | 'knowledge' | 'verification';

type Activity = {
  id: string;
  title: string;
  context: string;
};

type AllowedDestination = {
  path: `/workspace/${string}`;
  scopeLabel: string;
};

// A future integration projects trusted, exact-scope checks into these destinations.
export type WorkspaceAccess =
  | { status: 'loading' | 'unavailable' | 'restricted' | 'error' }
  | {
      status: 'authorized';
      accountLabel: string;
      destinations: Readonly<
        Partial<Record<WorkspaceTool, AllowedDestination>>
      >;
      activity: readonly Activity[];
    };

export const workspaceAccess: WorkspaceAccess = { status: 'unavailable' };

export const exampleActivity: readonly Activity[] = [
  {
    id: 'village',
    title: 'Village profile updated',
    context: 'Example village record',
  },
  {
    id: 'source',
    title: 'Citation added to a history entry',
    context: 'Example source record',
  },
];
