import { DEFAULT_INTERVIEW_CONTEXT, type AtlasInterviewContext } from '../entities/atlas-voice.entities';

export function mergeInterviewContext({
  existing,
  patch,
}: {
  existing?: AtlasInterviewContext | null;
  patch: Partial<AtlasInterviewContext>;
}): AtlasInterviewContext {
  return {
    ...DEFAULT_INTERVIEW_CONTEXT,
    ...(existing || {}),
    ...(typeof patch.roleTitle === 'string' ? { roleTitle: patch.roleTitle.slice(0, 200) } : {}),
    ...(typeof patch.candidateBio === 'string' ? { candidateBio: patch.candidateBio.slice(0, 8000) } : {}),
    ...(patch.speechLang === 'en-US' || patch.speechLang === 'id-ID' ? { speechLang: patch.speechLang } : {}),
  };
}
