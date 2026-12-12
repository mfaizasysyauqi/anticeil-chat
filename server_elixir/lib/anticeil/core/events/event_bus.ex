defmodule Anticeil.Core.Events.EventBus do
  @moduledoc """
  Event bus lintas fitur dan lintas runtime.

  - `publish/2` / `subscribe/1` membungkus `Phoenix.PubSub`.
  - `request_compute/2` mengirim envelope `compute.request` untuk worker Rust
    (transport Redis Streams dipasang di adapter bridge).
  """

  @pubsub Anticeil.PubSub
  @topic_prefix "anticeil:event:"

  def topic_name(topic) when is_binary(topic), do: @topic_prefix <> topic

  def subscribe(topic) when is_binary(topic) do
    Phoenix.PubSub.subscribe(@pubsub, topic_name(topic))
  end

  def unsubscribe(topic) when is_binary(topic) do
    Phoenix.PubSub.unsubscribe(@pubsub, topic_name(topic))
  end

  def publish(topic, event) when is_binary(topic) do
    Phoenix.PubSub.broadcast(@pubsub, topic_name(topic), {:anticeil_event, topic, event})
  end

  def request_compute(op, payload) when is_binary(op) do
    id = Anticeil.Core.Ids.generate_ap_id(26)

    event = %{
      "type" => "compute.request",
      "id" => id,
      "op" => op,
      "payload" => payload,
      "ts" => Anticeil.Core.Time.now_iso()
    }

    publish("rust:compute", event)
    {:ok, id, event}
  end

  def compute_envelope(type, id, fields) when type in ["compute.request", "compute.result"] do
    Map.merge(
      %{"type" => type, "id" => id, "ts" => Anticeil.Core.Time.now_iso()},
      fields
    )
  end
end
