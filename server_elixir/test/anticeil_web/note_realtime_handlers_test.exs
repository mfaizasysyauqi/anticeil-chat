defmodule AnticeilWeb.NoteRealtimeHandlersTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Notetaker.Data.MeetingNotes
  alias Anticeil.Realtime.Handlers

  test "joins the note room and persists realtime updates" do
    session = sign_up("note-realtime@example.com")
    token = session["token"]
    decoded = Anticeil.Core.Jwt.verify(token)
    principal = Anticeil.Core.Principal.verify_principal_active(decoded)
    user_id = to_string(principal["id"] || principal["sub"])

    created =
      request(
        :post,
        "/v1/users/me/meeting-notes",
        %{"id" => "note_rt_1", "title" => "Rapat"},
        token
      )

    assert created.status == 200

    state = %{sid: "sid-test", user: %{"id" => user_id, "name" => "Tester"}}

    {_state, join_replies} = Handlers.handle_event("NOTE_JOIN", %{"noteId" => "note_rt_1"}, state)
    assert {:join_room, "note:note_rt_1"} in join_replies
    assert Enum.any?(join_replies, &match?({:ack, %{success: true}}, &1))

    note = MeetingNotes.get_owned(user_id, "note_rt_1")

    note =
      Map.put(note, "notes", %{
        "summary" => "",
        "topics" => [],
        "decisions" => [],
        "actionItems" => [],
        "openQuestions" => [],
        "blocks" => [%{"id" => "b1", "type" => "heading", "text" => "Halo"}]
      })

    {_state, update_replies} =
      Handlers.handle_event(
        "NOTE_UPDATE",
        %{"noteId" => "note_rt_1", "note" => note},
        state
      )

    assert Enum.any?(update_replies, &match?({:ack, %{success: true}}, &1))

    saved = MeetingNotes.get_owned(user_id, "note_rt_1")
    assert [%{"text" => "Halo"}] = saved["notes"]["blocks"]
  end
end
