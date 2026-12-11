import { useMemo, useState } from 'react';
import type React from 'react';
import type { MentionOption } from '@/features/chat-input/presentation/components/mention-autocomplete';
import type { ColonyMember, ColonyCustomRole } from '@/features/chat/domain/entities/chat-types';

interface MentionTrigger {
  query: string;
  atIndex: number;
}

interface UseMentionAutocompleteParams {
  inputText: string;
  setInputText: (text: string) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  members: ColonyMember[];
  roles: ColonyCustomRole[];
  t: (key: string, params?: Record<string, any>) => string;
}

function getMentionTrigger(text: string, cursorPos: number): MentionTrigger | null {
  const textBeforeCursor = text.slice(0, cursorPos);
  const match = textBeforeCursor.match(/(?:^|\s)@([a-zA-Z0-9_\-\s]{0,30})$/);
  if (!match) return null;
  const matchStr = match[0];
  const atIndex =
    textBeforeCursor.length -
    matchStr.length +
    (matchStr.startsWith(' ') || matchStr.startsWith('\n') ? 1 : 0);
  return { query: match[1], atIndex };
}

export function useMentionAutocomplete({
  inputText,
  setInputText,
  textareaRef,
  members,
  roles,
  t,
}: UseMentionAutocompleteParams) {
  const [isMentionOpen, setIsMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState('');
  const [mentionSelectedIndex, setMentionSelectedIndex] = useState(0);

  const updateMentionState = (text: string, cursorPos?: number) => {
    const pos = cursorPos ?? textareaRef.current?.selectionStart ?? text.length;
    const trigger = getMentionTrigger(text, pos);
    if (trigger) {
      setMentionQuery(trigger.query);
      setIsMentionOpen(true);
    } else {
      setIsMentionOpen(false);
      setMentionQuery('');
      setMentionSelectedIndex(0);
    }
  };

  const filteredMentionItems = useMemo<MentionOption[]>(() => {
    if (!isMentionOpen) return [];
    const cleanQ = (mentionQuery || '').toLowerCase().trim();

    const atlasOption: MentionOption = {
      id: 'special_atlas',
      type: 'member' as const,
      label: t('Atlas Agent'),
      value: '@atlas',
      name: t('Atlas Agent'),
      tag: '@atlas',
      avatar: '/atlas-head.png',
      status: 'online',
      description: t('Tanya asisten pintar AI Atlas di saluran ini.'),
    };

    const isAtlasMatch =
      !cleanQ || 'atlas'.includes(cleanQ) || 'agent'.includes(cleanQ) || '@atlas'.includes(cleanQ);

    const regularMems: MentionOption[] = members
      .map((m) => {
        const cleanName = m.name?.trim() || t('Pengguna');
        const cleanUsername =
          m.username?.replace(/^@/, '').trim() ||
          (m.email ? m.email.split('@')[0]?.trim() : '') ||
          cleanName.toLowerCase().replace(/\s+/g, '');
        const handle = `@${cleanUsername}`;
        return {
          id: `member_${m.id}`,
          type: 'member' as const,
          label: cleanName,
          value: `@${cleanUsername}`,
          name: cleanName,
          tag: handle,
          avatar: m.avatar,
          status: m.status || 'offline',
        };
      })
      .filter(
        (m) =>
          !cleanQ ||
          m.name.toLowerCase().includes(cleanQ) ||
          m.value.toLowerCase().includes(cleanQ) ||
          (m.tag && m.tag.toLowerCase().includes(cleanQ)),
      );

    const mems: MentionOption[] = [...(isAtlasMatch ? [atlasOption] : []), ...regularMems];

    const specials: MentionOption[] = [
      {
        id: 'special_everyone',
        type: 'special' as const,
        label: '@everyone',
        value: '@everyone',
        name: '@everyone',
        description: t('Notify everyone who has permission to view this channel.'),
      },
      {
        id: 'special_here',
        type: 'special' as const,
        label: '@here',
        value: '@here',
        name: '@here',
        description: t('Notify everyone online who has permission to view this channel.'),
      },
      {
        id: 'special_game',
        type: 'special' as const,
        label: '@game',
        value: '@game',
        name: '@game',
        description: t('Mention a game'),
      },
      {
        id: 'special_time',
        type: 'special' as const,
        label: '@time',
        value: '@time',
        name: '@time',
        description: t("Refer to a time dynamically in the viewer's time zone"),
      },
    ].filter(
      (s) =>
        !cleanQ ||
        s.label.toLowerCase().includes(cleanQ) ||
        s.label.replace(/^@/, '').toLowerCase().includes(cleanQ),
    );

    const validRoles =
      roles.length > 0
        ? roles
        : [
            {
              id: 'role_new_role',
              colonyId: 'colony-1',
              name: 'new role',
              color: 'var(--muted-foreground)',
              permissions: ['VIEW_CHANNEL', 'SEND_MESSAGES'],
            },
          ];

    const rols: MentionOption[] = validRoles
      .map((r) => {
        const roleName = r.name.replace(/^@/, '').trim();
        return {
          id: `role_${r.id}`,
          type: 'role' as const,
          label: `@${roleName}`,
          value: `@${roleName}`,
          name: `@${roleName}`,
          description: t('Notify users with this role who have permission to view this channel.'),
          color: r.color || 'var(--muted-foreground)',
        };
      })
      .filter(
        (r) =>
          !cleanQ ||
          r.label.toLowerCase().includes(cleanQ) ||
          r.label.replace(/^@/, '').toLowerCase().includes(cleanQ),
      );

    return [...mems, ...specials, ...rols];
  }, [isMentionOpen, mentionQuery, members, roles, t]);

  const handleSelectMention = (item: MentionOption) => {
    const textarea = textareaRef.current;
    const cursorPos = textarea?.selectionStart ?? inputText.length;
    const trigger = getMentionTrigger(inputText, cursorPos);

    const textToInsert = `${item.value} `;
    let newText = '';
    let newCursorPos = 0;

    if (trigger) {
      const beforeAt = inputText.slice(0, trigger.atIndex);
      const afterCursor = inputText.slice(cursorPos);
      newText = `${beforeAt}${textToInsert}${afterCursor}`;
      newCursorPos = beforeAt.length + textToInsert.length;
    } else {
      newText = `${inputText}${inputText.endsWith(' ') || !inputText ? '' : ' '}${textToInsert}`;
      newCursorPos = newText.length;
    }

    setInputText(newText);
    setIsMentionOpen(false);
    setMentionSelectedIndex(0);

    requestAnimationFrame(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(newCursorPos, newCursorPos);
      }
    });
  };

  const handleOpenMentionDirectly = () => {
    const textarea = textareaRef.current;
    const needsSpace = inputText.length > 0 && !inputText.endsWith(' ');
    const newText = `${inputText}${needsSpace ? ' ' : ''}@`;
    setInputText(newText);
    setIsMentionOpen(true);
    setMentionQuery('');
    setMentionSelectedIndex(0);
    requestAnimationFrame(() => {
      if (textarea) {
        textarea.focus();
        textarea.setSelectionRange(newText.length, newText.length);
      }
    });
  };

  return {
    isMentionOpen,
    setIsMentionOpen,
    mentionQuery,
    mentionSelectedIndex,
    setMentionSelectedIndex,
    filteredMentionItems,
    updateMentionState,
    handleSelectMention,
    handleOpenMentionDirectly,
  };
}

export type { UseMentionAutocompleteParams };
