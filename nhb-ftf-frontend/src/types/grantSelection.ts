/**
 * Selected grants. The grant ids stay in BigQuery: the frontend only holds the id of the query
 * that selected them, and sends it to every API.
 * A new object means a new query, also when the id is the same: the views reload on it.
 */
export interface GrantSelection {
  query_id: string | null; // null: no grants
  num_grants: number;
  isPending?: boolean; // The backend is still selecting the grants
}

export const EMPTY_GRANT_SELECTION: GrantSelection = { query_id: null, num_grants: 0 };
export const PENDING_GRANT_SELECTION: GrantSelection = { query_id: null, num_grants: 0, isPending: true };
