defmodule Anticeil.Features.Copilot.Types do
  @allowed_modes MapSet.new(["warm_up", "interview", "live_dub", "full_assist"])

  @allowed_target_apps MapSet.new([
                         "colony_voice",
                         "google_meet",
                         "zoom",
                         "microsoft_teams",
                         "discord"
                       ])

  @tier_rank %{"free" => 0, "pollen" => 1, "nectar" => 2, "royal" => 3}

  @water_daily_seconds %{
    "free" => 600,
    "pollen" => 1_800,
    "nectar" => 3_600,
    "royal" => 7_200
  }

  @trial_cooldown_ms 6 * 60 * 60 * 1000

  @dew_packs %{
    "pass_starter_30" => %{
      id: "pass_starter_30",
      name: "Starter • 60 Dew",
      dewAmount: 60,
      priceIdr: 19_000,
      tagline: "Dew Permanen untuk Toko Dew, 60–120 mnt Copilot, atau Atlas Agent"
    },
    "pass_interview_120" => %{
      id: "pass_interview_120",
      name: "Populer • 240 Dew",
      dewAmount: 240,
      priceIdr: 59_000,
      tagline: "Paket paling populer untuk belanja kosmetik Toko Dew & layanan AI"
    },
    "pass_sprint_300" => %{
      id: "pass_sprint_300",
      name: "Pro • 550 Dew",
      dewAmount: 550,
      priceIdr: 129_000,
      tagline: "Kurs Dew terbaik untuk koleksi Toko Dew & pemakaian intensif AI/Voice"
    }
  }

  @default_kokoro_presets [
    %{
      id: "kokoro_af_heart",
      name: "Heart (US Clear Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "af_heart",
      ownerUserId: nil,
      language: "en",
      description: "Default crisp conversational English voice"
    },
    %{
      id: "kokoro_am_adam",
      name: "Adam (US Confident Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "am_adam",
      ownerUserId: nil,
      language: "en",
      description: "Clear technical briefing & product pitch voice"
    },
    %{
      id: "kokoro_af_bella",
      name: "Bella (US Warm Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "af_bella",
      ownerUserId: nil,
      language: "en",
      description: "Polished empathetic tone for interviews & standups"
    },
    %{
      id: "kokoro_am_michael",
      name: "Michael (US Executive Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "am_michael",
      ownerUserId: nil,
      language: "en",
      description: "Deep balanced timbre for leadership & client calls"
    },
    %{
      id: "kokoro_bf_emma",
      name: "Emma (UK Studio Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "bf_emma",
      ownerUserId: nil,
      language: "en",
      description: "British English articulate voice pack"
    },
    %{
      id: "kokoro_bm_george",
      name: "George (UK Studio Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "bm_george",
      ownerUserId: nil,
      language: "en",
      description: "British formal tone for global panels"
    },
    %{
      id: "kokoro_ff_siwis",
      name: "Siwis (FR Studio Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "ff_siwis",
      ownerUserId: nil,
      language: "fr",
      description: "Multilingual European voice pack"
    },
    %{
      id: "kokoro_jf_alpha",
      name: "Alpha (JP Natural Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "jf_alpha",
      ownerUserId: nil,
      language: "ja",
      description: "Japanese technical call preset"
    },
    %{
      id: "kokoro_af_nicole",
      name: "Nicole (US Soft Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "af_nicole",
      ownerUserId: nil,
      language: "en",
      description: "Soft conversational tone for demos & explainers"
    },
    %{
      id: "kokoro_af_sarah",
      name: "Sarah (US Friendly Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "af_sarah",
      ownerUserId: nil,
      language: "en",
      description: "Friendly everyday voice for product walkthroughs"
    },
    %{
      id: "kokoro_am_eric",
      name: "Eric (US Neutral Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "am_eric",
      ownerUserId: nil,
      language: "en",
      description: "Neutral male voice for status updates"
    },
    %{
      id: "kokoro_am_onyx",
      name: "Onyx (US Deep Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "am_onyx",
      ownerUserId: nil,
      language: "en",
      description: "Deep resonant voice for narration"
    },
    %{
      id: "kokoro_bf_isabella",
      name: "Isabella (UK Elegant Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "bf_isabella",
      ownerUserId: nil,
      language: "en",
      description: "Elegant British tone for executive summaries"
    },
    %{
      id: "kokoro_bm_lewis",
      name: "Lewis (UK Calm Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "bm_lewis",
      ownerUserId: nil,
      language: "en",
      description: "Calm British voice for long-form reading"
    },
    %{
      id: "kokoro_ef_dora",
      name: "Dora (ES Warm Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "ef_dora",
      ownerUserId: nil,
      language: "es",
      description: "Spanish warm female preset"
    },
    %{
      id: "kokoro_em_alex",
      name: "Alex (ES Clear Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "em_alex",
      ownerUserId: nil,
      language: "es",
      description: "Spanish clear male preset"
    },
    %{
      id: "kokoro_hf_alpha",
      name: "Alpha (HI Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "hf_alpha",
      ownerUserId: nil,
      language: "hi",
      description: "Hindi female preset"
    },
    %{
      id: "kokoro_hm_omega",
      name: "Omega (HI Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "hm_omega",
      ownerUserId: nil,
      language: "hi",
      description: "Hindi male preset"
    },
    %{
      id: "kokoro_if_sara",
      name: "Sara (IT Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "if_sara",
      ownerUserId: nil,
      language: "it",
      description: "Italian female preset"
    },
    %{
      id: "kokoro_im_nicola",
      name: "Nicola (IT Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "im_nicola",
      ownerUserId: nil,
      language: "it",
      description: "Italian male preset"
    },
    %{
      id: "kokoro_jf_gongitsune",
      name: "Gongitsune (JP Story Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "jf_gongitsune",
      ownerUserId: nil,
      language: "ja",
      description: "Japanese storytelling female preset"
    },
    %{
      id: "kokoro_jm_kumo",
      name: "Kumo (JP Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "jm_kumo",
      ownerUserId: nil,
      language: "ja",
      description: "Japanese male preset"
    },
    %{
      id: "kokoro_pf_dora",
      name: "Dora (PT Female)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "pf_dora",
      ownerUserId: nil,
      language: "pt",
      description: "Portuguese female preset"
    },
    %{
      id: "kokoro_pm_alex",
      name: "Alex (PT Male)",
      provider: "kokoro_preset",
      requiredTier: "free",
      embeddingRef: "pm_alex",
      ownerUserId: nil,
      language: "pt",
      description: "Portuguese male preset"
    }
  ]

  @kokoro_to_openai_voice %{
    "af_heart" => "nova",
    "af_bella" => "shimmer",
    "af_sarah" => "alloy",
    "am_adam" => "onyx",
    "am_michael" => "echo",
    "bf_emma" => "fable",
    "bm_george" => "onyx",
    "bm_daniel" => "onyx",
    "ff_siwis" => "alloy",
    "jf_alpha" => "nova"
  }

  def allowed_modes, do: @allowed_modes
  def allowed_target_apps, do: @allowed_target_apps
  def tier_rank, do: @tier_rank
  def water_daily_seconds, do: @water_daily_seconds

  def water_daily_seconds(tier) do
    Map.get(@water_daily_seconds, to_string(tier || "free"), @water_daily_seconds["free"])
  end

  def trial_cooldown_ms, do: @trial_cooldown_ms
  def copilot_dew_packs, do: @dew_packs
  def default_kokoro_presets, do: @default_kokoro_presets
  def kokoro_to_openai_voice_map, do: @kokoro_to_openai_voice

  def sanitize_mode(raw) do
    mode = (raw || "interview") |> to_string() |> String.trim() |> String.downcase()
    if MapSet.member?(@allowed_modes, mode), do: mode, else: "interview"
  end

  def sanitize_target_app(raw) do
    target = (raw || "colony_voice") |> to_string() |> String.trim() |> String.downcase()
    if MapSet.member?(@allowed_target_apps, target), do: target, else: "colony_voice"
  end
end
