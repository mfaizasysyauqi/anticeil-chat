export type ColonyRole =
  | 'owner'
  | 'admin'
  | 'moderator'
  | 'member'
  | 'bot'
  | 'platform_admin'
  | 'platform_operator'
  | 'project_admin'
  | 'project_editor'
  | 'project_viewer'
  | 'creator'
  | 'pro'
  | (string & {});
