import { Lead, CRMState, CURRENT_SCHEMA_VERSION } from '../types';

const STORAGE_KEY = 'vertex_crm_data';

export const migrations = {
  // Example migration for future use
  // 2: (data: any) => ({ ...data, version: 2, leads: data.leads.map(l => ({ ...l, newField: '' })) })
};

export function loadState(): CRMState {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return {
      version: CURRENT_SCHEMA_VERSION,
      leads: [],
      customers: [],
      smartViews: [
        {
          id: 'all',
          name: 'All Leads',
          filters: [],
          sortBy: 'updatedAt',
          sortOrder: 'desc'
        },
        {
          id: 'high-value',
          name: 'High Value (> $5k)',
          filters: [{ field: 'value', operator: 'greaterThan', value: 5000 }],
          sortBy: 'value',
          sortOrder: 'desc'
        }
      ]
    };
  }

  let data = JSON.parse(saved);

  // Ensure default smart views exist
  const defaultViews = [
    {
      id: 'all',
      name: 'All Leads',
      filters: [],
      sortBy: 'updatedAt',
      sortOrder: 'desc'
    },
    {
      id: 'high-value',
      name: 'High Value (> $5k)',
      filters: [{ field: 'value', operator: 'greaterThan', value: 5000 }],
      sortBy: 'value',
      sortOrder: 'desc'
    }
  ];

  if (!data.smartViews) {
    data.smartViews = defaultViews;
  } else {
    defaultViews.forEach(dv => {
      if (!data.smartViews.find((v: any) => v.id === dv.id)) {
        data.smartViews.push(dv);
      }
    });
  }

  // Migration Logic
  while (data.version < CURRENT_SCHEMA_VERSION) {
    const nextVersion = (data.version + 1) as keyof typeof migrations;
    if (migrations[nextVersion]) {
      data = (migrations[nextVersion] as any)(data);
    } else {
      data.version = CURRENT_SCHEMA_VERSION;
    }
  }

  return data;
}

export function saveState(state: CRMState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
