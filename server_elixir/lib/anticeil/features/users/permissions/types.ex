defmodule AnticeilChatApi.Features.Users.Permissions.Types do
  @default_privacy_settings %{
    safeDirectMessaging: "safe",
    allowDmsFromServerMembers: true,
    allowFriendRequestsFrom: %{everyone: true, friendsOfFriends: true, serverMembers: true},
    useDataForImprovement: true,
    useDataForPersonalization: true,
    voiceE2eeEnabled: true,
    profileVisibility: "everyone",
    showConnectedAccounts: true,
    showProfileActivity: true,
    hideEmailAndPhone: false,
    hideAgeRestrictedOnIos: false,
    explicitMediaFilter: "blur",
    dmSpamFilter: "friends",
    allowAgeRestrictedServers: false,
    useVoiceForImprovement: true
  }

  @default_activity_privacy_settings %{
    shareMyActivity: true,
    shareWhenOnline: true,
    shareWhenStreaming: true,
    shareServerScope: "all",
    allowFriendsJoinGame: true,
    allowVoiceParticipantsJoinGame: true,
    colonyPrivacyMap: %{},
    activityJoinOverrides: %{}
  }

  @default_permissions_settings %{
    contentFilterTab: "mature",
    contentFilterSettings: %{
      mature: %{friends: "show", others: "block", server: "show"},
      graphic: %{friends: "show", others: "block", server: "show"}
    },
    allowAgeRestrictedCommands: false,
    allowAgeRestrictedIos: false,
    spamFilterOption: "non-friends",
    enableMessageRequests: true,
    showPersonalizedFriendRequests: true,
    allowGameDmsAndInvites: true,
    gameDmsVisibility: "all",
    allowDmsFromServerMembers: true,
    colonyDmOverrides: %{},
    allowFriendRequestsFrom: %{everyone: true, friendsOfFriends: true, serverMembers: true}
  }

  def default_privacy_settings, do: @default_privacy_settings
  def default_activity_privacy_settings, do: @default_activity_privacy_settings
  def default_permissions_settings, do: @default_permissions_settings

  def get_field(map, key) when is_map(map) do
    cond do
      Map.has_key?(map, key) -> map[key]
      is_atom(key) -> Map.get(map, to_string(key))
      is_binary(key) -> Map.get(map, String.to_existing_atom(key))
      true -> nil
    end
  rescue
    ArgumentError -> Map.get(map, key)
  end

  def get_field(_, _), do: nil

  def present_field(map, key) when is_map(map) do
    cond do
      Map.has_key?(map, key) -> true
      is_atom(key) -> Map.has_key?(map, to_string(key))
      is_binary(key) -> Map.has_key?(map, String.to_existing_atom(key))
      true -> false
    end
  rescue
    ArgumentError -> Map.has_key?(map, key)
  end

  def present_field(_, _), do: false
end
