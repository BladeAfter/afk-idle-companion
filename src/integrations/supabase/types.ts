export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_telegram_users: {
        Row: {
          granted_at: string
          note: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          note?: string
          telegram_id: number
        }
        Update: {
          granted_at?: string
          note?: string
          telegram_id?: number
        }
        Relationships: []
      }
      ambassador_claims: {
        Row: {
          created_at: string
          day: string
          gold: number
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          gold?: number
          telegram_id: number
        }
        Update: {
          created_at?: string
          day?: string
          gold?: number
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "ambassador_claims_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      arena_attempt_purchases: {
        Row: {
          created_at: string
          day: string
          diamonds_spent: number
          id: string
          purchase_index: number
          request_id: string
          telegram_id: number
          vip_level: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          diamonds_spent: number
          id?: string
          purchase_index: number
          request_id: string
          telegram_id: number
          vip_level: number
        }
        Update: {
          created_at?: string
          day?: string
          diamonds_spent?: number
          id?: string
          purchase_index?: number
          request_id?: string
          telegram_id?: number
          vip_level?: number
        }
        Relationships: [
          {
            foreignKeyName: "arena_attempt_purchases_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      arena_battles: {
        Row: {
          attacker_id: number
          attacker_name: string
          attacker_rating: number
          attacker_win: boolean
          created_at: string
          defender_id: number
          defender_name: string
          defender_rating: number
          id: string
          rating_delta: number
          request_id: string
          seed: number
        }
        ComputedFields: never
        Insert: {
          attacker_id: number
          attacker_name?: string
          attacker_rating: number
          attacker_win: boolean
          created_at?: string
          defender_id: number
          defender_name?: string
          defender_rating: number
          id?: string
          rating_delta: number
          request_id?: string
          seed: number
        }
        Update: {
          attacker_id?: number
          attacker_name?: string
          attacker_rating?: number
          attacker_win?: boolean
          created_at?: string
          defender_id?: number
          defender_name?: string
          defender_rating?: number
          id?: string
          rating_delta?: number
          request_id?: string
          seed?: number
        }
        Relationships: []
      }
      arena_daily_attempts: {
        Row: {
          day: string
          extra_purchased: number
          telegram_id: number
          updated_at: string
          used_attempts: number
        }
        ComputedFields: never
        Insert: {
          day: string
          extra_purchased?: number
          telegram_id: number
          updated_at?: string
          used_attempts?: number
        }
        Update: {
          day?: string
          extra_purchased?: number
          telegram_id?: number
          updated_at?: string
          used_attempts?: number
        }
        Relationships: [
          {
            foreignKeyName: "arena_daily_attempts_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      arena_league_config: {
        Row: {
          elo_k: number
          id: string
          leagues: NonNullable<Json>
          max_repeat_opponent_daily: number
          min_season_battles: number
          season_duration_days: number
          season_reset_ratio: number
          supreme_top_limit: number
          updated_at: string
          updated_by: number | null
        }
        ComputedFields: never
        Insert: {
          elo_k?: number
          id: string
          leagues: NonNullable<Json>
          max_repeat_opponent_daily?: number
          min_season_battles?: number
          season_duration_days?: number
          season_reset_ratio?: number
          supreme_top_limit?: number
          updated_at?: string
          updated_by?: number | null
        }
        Update: {
          elo_k?: number
          id?: string
          leagues?: NonNullable<Json>
          max_repeat_opponent_daily?: number
          min_season_battles?: number
          season_duration_days?: number
          season_reset_ratio?: number
          supreme_top_limit?: number
          updated_at?: string
          updated_by?: number | null
        }
        Relationships: []
      }
      arena_profiles: {
        Row: {
          active_title: string | null
          active_title_season: number | null
          avatar_hero: string
          current_season_number: number
          defense: NonNullable<Json>
          defense_power: number
          highest_league: string
          highest_rating: number
          losses: number
          player_name: string
          rating: number
          season_battles: number
          season_highest_league: string
          season_highest_rating: number
          telegram_id: number
          updated_at: string
          wins: number
        }
        ComputedFields: never
        Insert: {
          active_title?: string | null
          active_title_season?: number | null
          avatar_hero?: string
          current_season_number?: number
          defense?: NonNullable<Json>
          defense_power?: number
          highest_league?: string
          highest_rating?: number
          losses?: number
          player_name?: string
          rating?: number
          season_battles?: number
          season_highest_league?: string
          season_highest_rating?: number
          telegram_id: number
          updated_at?: string
          wins?: number
        }
        Update: {
          active_title?: string | null
          active_title_season?: number | null
          avatar_hero?: string
          current_season_number?: number
          defense?: NonNullable<Json>
          defense_power?: number
          highest_league?: string
          highest_rating?: number
          losses?: number
          player_name?: string
          rating?: number
          season_battles?: number
          season_highest_league?: string
          season_highest_rating?: number
          telegram_id?: number
          updated_at?: string
          wins?: number
        }
        Relationships: []
      }
      arena_promotion_claims: {
        Row: {
          claimed_at: string
          gold_awarded: number
          honor_awarded: number
          league_id: string
          season_number: number
          telegram_id: number
          title_key: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          gold_awarded?: number
          honor_awarded?: number
          league_id: string
          season_number?: number
          telegram_id: number
          title_key?: string | null
        }
        Update: {
          claimed_at?: string
          gold_awarded?: number
          honor_awarded?: number
          league_id?: string
          season_number?: number
          telegram_id?: number
          title_key?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "arena_promotion_claims_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      arena_rating_history: {
        Row: {
          created_at: string
          delta: number
          event_type: string
          gold_awarded: number
          honor_awarded: number
          id: string
          league_after: string
          league_before: string
          meta: NonNullable<Json>
          rating_after: number
          rating_before: number
          season_number: number
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          event_type: string
          gold_awarded?: number
          honor_awarded?: number
          id?: string
          league_after: string
          league_before: string
          meta?: NonNullable<Json>
          rating_after: number
          rating_before: number
          season_number?: number
          telegram_id: number
        }
        Update: {
          created_at?: string
          delta?: number
          event_type?: string
          gold_awarded?: number
          honor_awarded?: number
          id?: string
          league_after?: string
          league_before?: string
          meta?: NonNullable<Json>
          rating_after?: number
          rating_before?: number
          season_number?: number
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "arena_rating_history_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      arena_season_results: {
        Row: {
          battles_played: number
          claim_request_id: string | null
          claimed_at: string | null
          created_at: string
          eligible: boolean
          final_division: string | null
          final_league: string
          final_rank: number
          final_rating: number
          id: string
          losses: number
          reward_gold: number
          reward_honor: number
          season_id: string
          season_number: number
          supreme_rank: number | null
          telegram_id: number
          title_key: string | null
          wins: number
        }
        ComputedFields: never
        Insert: {
          battles_played?: number
          claim_request_id?: string | null
          claimed_at?: string | null
          created_at?: string
          eligible?: boolean
          final_division?: string | null
          final_league: string
          final_rank: number
          final_rating: number
          id?: string
          losses?: number
          reward_gold?: number
          reward_honor?: number
          season_id: string
          season_number: number
          supreme_rank?: number | null
          telegram_id: number
          title_key?: string | null
          wins?: number
        }
        Update: {
          battles_played?: number
          claim_request_id?: string | null
          claimed_at?: string | null
          created_at?: string
          eligible?: boolean
          final_division?: string | null
          final_league?: string
          final_rank?: number
          final_rating?: number
          id?: string
          losses?: number
          reward_gold?: number
          reward_honor?: number
          season_id?: string
          season_number?: number
          supreme_rank?: number | null
          telegram_id?: number
          title_key?: string | null
          wins?: number
        }
        Relationships: [
          {
            foreignKeyName: "arena_season_results_season_id_fkey"
            columns: ["season_id"]
            isOneToOne: false
            referencedRelation: "arena_seasons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "arena_season_results_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      arena_seasons: {
        Row: {
          created_at: string
          duration_days: number
          ends_at: string
          finalized_at: string | null
          id: string
          name: string
          reset_ratio: number
          season_number: number
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_days?: number
          ends_at: string
          finalized_at?: string | null
          id?: string
          name: string
          reset_ratio?: number
          season_number: number
          started_at?: string
          status?: string
        }
        Update: {
          created_at?: string
          duration_days?: number
          ends_at?: string
          finalized_at?: string | null
          id?: string
          name?: string
          reset_ratio?: number
          season_number?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      campaign_milestone_claims: {
        Row: {
          claimed_at: string
          diamonds_awarded: number
          milestone_kind: string
          request_id: string
          stage: number
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          diamonds_awarded: number
          milestone_kind: string
          request_id: string
          stage: number
          telegram_id: number
        }
        Update: {
          claimed_at?: string
          diamonds_awarded?: number
          milestone_kind?: string
          request_id?: string
          stage?: number
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "campaign_milestone_claims_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      client_perf_metrics: {
        Row: {
          auto_optimize: boolean
          avg_fps: number
          connection_errors: number
          created_at: string
          data_saver: boolean
          heaviest_asset: string
          heaviest_asset_kb: number
          heaviest_screen: string
          id: string
          load_failures: number
          load_ms: number
          quality: string
          reconnects: number
          screen_render_ms: number
          transfer_kb: number
        }
        ComputedFields: never
        Insert: {
          auto_optimize?: boolean
          avg_fps: number
          connection_errors?: number
          created_at?: string
          data_saver?: boolean
          heaviest_asset?: string
          heaviest_asset_kb?: number
          heaviest_screen?: string
          id?: string
          load_failures?: number
          load_ms: number
          quality: string
          reconnects?: number
          screen_render_ms?: number
          transfer_kb?: number
        }
        Update: {
          auto_optimize?: boolean
          avg_fps?: number
          connection_errors?: number
          created_at?: string
          data_saver?: boolean
          heaviest_asset?: string
          heaviest_asset_kb?: number
          heaviest_screen?: string
          id?: string
          load_failures?: number
          load_ms?: number
          quality?: string
          reconnects?: number
          screen_render_ms?: number
          transfer_kb?: number
        }
        Relationships: []
      }
      diamond_accounts: {
        Row: {
          campaign_diamonds: number
          free_earned_diamonds: number
          mined_diamonds: number
          non_withdrawable_balance: number
          purchased_diamonds: number
          telegram_id: number
          total_spent_diamonds: number
          updated_at: string
          withdrawable_diamonds: number
        }
        ComputedFields: never
        Insert: {
          campaign_diamonds?: number
          free_earned_diamonds?: number
          mined_diamonds?: number
          non_withdrawable_balance?: number
          purchased_diamonds?: number
          telegram_id: number
          total_spent_diamonds?: number
          updated_at?: string
          withdrawable_diamonds?: number
        }
        Update: {
          campaign_diamonds?: number
          free_earned_diamonds?: number
          mined_diamonds?: number
          non_withdrawable_balance?: number
          purchased_diamonds?: number
          telegram_id?: number
          total_spent_diamonds?: number
          updated_at?: string
          withdrawable_diamonds?: number
        }
        Relationships: [
          {
            foreignKeyName: "diamond_accounts_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: true
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      diamond_economy_config: {
        Row: {
          campaign_milestones_enabled: boolean
          campaign_reward_10: number
          campaign_reward_5: number
          campaign_reward_50: number
          daily_account_cap: number
          free_diamonds_withdrawable: boolean
          id: string
          max_requests_per_minute: number
          min_account_age_days: number
          min_campaign_stage: number
          min_hero_level: number
          mining_enabled: boolean
          rates_per_day: NonNullable<Json>
          slot_unlock_stages: number[]
          storage_cap_hours: number
          ton_per_10k_diamonds: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_milestones_enabled?: boolean
          campaign_reward_10?: number
          campaign_reward_5?: number
          campaign_reward_50?: number
          daily_account_cap?: number
          free_diamonds_withdrawable?: boolean
          id?: string
          max_requests_per_minute?: number
          min_account_age_days?: number
          min_campaign_stage?: number
          min_hero_level?: number
          mining_enabled?: boolean
          rates_per_day?: NonNullable<Json>
          slot_unlock_stages?: number[]
          storage_cap_hours?: number
          ton_per_10k_diamonds?: number
          updated_at?: string
        }
        Update: {
          campaign_milestones_enabled?: boolean
          campaign_reward_10?: number
          campaign_reward_5?: number
          campaign_reward_50?: number
          daily_account_cap?: number
          free_diamonds_withdrawable?: boolean
          id?: string
          max_requests_per_minute?: number
          min_account_age_days?: number
          min_campaign_stage?: number
          min_hero_level?: number
          mining_enabled?: boolean
          rates_per_day?: NonNullable<Json>
          slot_unlock_stages?: number[]
          storage_cap_hours?: number
          ton_per_10k_diamonds?: number
          updated_at?: string
        }
        Relationships: []
      }
      diamond_ledger: {
        Row: {
          amount: number
          bucket: string
          created_at: string
          id: string
          meta: NonNullable<Json>
          request_id: string
          source: string
          telegram_id: number
          withdrawable_delta: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          bucket: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          request_id: string
          source: string
          telegram_id: number
          withdrawable_delta?: number
        }
        Update: {
          amount?: number
          bucket?: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          request_id?: string
          source?: string
          telegram_id?: number
          withdrawable_delta?: number
        }
        Relationships: [
          {
            foreignKeyName: "diamond_ledger_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      economy_request_log: {
        Row: {
          action: string
          created_at: string
          id: string
          meta: NonNullable<Json>
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          telegram_id: number
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          telegram_id?: number
        }
        Relationships: []
      }
      economy_suspicious_flags: {
        Row: {
          created_at: string
          details: NonNullable<Json>
          id: string
          reason: string
          reviewed_at: string | null
          reviewed_by: number | null
          severity: string
          status: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          reason: string
          reviewed_at?: string | null
          reviewed_by?: number | null
          severity?: string
          status?: string
          telegram_id: number
        }
        Update: {
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: number | null
          severity?: string
          status?: string
          telegram_id?: number
        }
        Relationships: []
      }
      friend_requests: {
        Row: {
          created_at: string
          receiver_id: number
          sender_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          receiver_id: number
          sender_id: number
        }
        Update: {
          created_at?: string
          receiver_id?: number
          sender_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "friend_requests_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
          {
            foreignKeyName: "friend_requests_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      friendship_gifts: {
        Row: {
          claimed: boolean
          day: string
          receiver_id: number
          sender_id: number
        }
        ComputedFields: never
        Insert: {
          claimed?: boolean
          day: string
          receiver_id: number
          sender_id: number
        }
        Update: {
          claimed?: boolean
          day?: string
          receiver_id?: number
          sender_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "friendship_gifts_receiver_id_fkey"
            columns: ["receiver_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
          {
            foreignKeyName: "friendship_gifts_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      friendship_summons: {
        Row: {
          cost: number
          count: number
          created_at: string
          hero_ids: NonNullable<Json>
          request_id: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          cost: number
          count: number
          created_at?: string
          hero_ids: NonNullable<Json>
          request_id: string
          telegram_id: number
        }
        Update: {
          cost?: number
          count?: number
          created_at?: string
          hero_ids?: NonNullable<Json>
          request_id?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "friendship_summons_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      friendship_wallets: {
        Row: {
          collected_day: string | null
          collected_today: number
          hearts: number
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          collected_day?: string | null
          collected_today?: number
          hearts?: number
          telegram_id: number
        }
        Update: {
          collected_day?: string | null
          collected_today?: number
          hearts?: number
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "friendship_wallets_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: true
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      friendships: {
        Row: {
          created_at: string
          high_id: number
          low_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          high_id: number
          low_id: number
        }
        Update: {
          created_at?: string
          high_id?: number
          low_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "friendships_high_id_fkey"
            columns: ["high_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
          {
            foreignKeyName: "friendships_low_id_fkey"
            columns: ["low_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      game_saves: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          player_name: string
          telegram_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          player_name?: string
          telegram_id: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          player_name?: string
          telegram_id?: number
          updated_at?: string
        }
        Relationships: []
      }
      guild_boss_hits: {
        Row: {
          created_at: string
          damage: number
          day: string
          guild_id: string
          hero_xp_participation: number
          id: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          damage: number
          day?: string
          guild_id: string
          hero_xp_participation?: number
          id?: string
          telegram_id: number
        }
        Update: {
          created_at?: string
          damage?: number
          day?: string
          guild_id?: string
          hero_xp_participation?: number
          id?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "guild_boss_hits_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_members: {
        Row: {
          contribution: number
          guild_id: string
          joined_at: string
          player_name: string
          role: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          contribution?: number
          guild_id: string
          joined_at?: string
          player_name?: string
          role?: string
          telegram_id: number
        }
        Update: {
          contribution?: number
          guild_id?: string
          joined_at?: string
          player_name?: string
          role?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "guild_members_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_requests: {
        Row: {
          created_at: string
          guild_id: string
          id: string
          player_name: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guild_id: string
          id?: string
          player_name?: string
          telegram_id: number
        }
        Update: {
          created_at?: string
          guild_id?: string
          id?: string
          player_name?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "guild_requests_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_wars: {
        Row: {
          created_at: string
          day: string
          guild_id: string
          hero_xp_participation: number
          id: string
          opponent_id: string
          telegram_id: number
          win: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day?: string
          guild_id: string
          hero_xp_participation?: number
          id?: string
          opponent_id: string
          telegram_id: number
          win: boolean
        }
        Update: {
          created_at?: string
          day?: string
          guild_id?: string
          hero_xp_participation?: number
          id?: string
          opponent_id?: string
          telegram_id?: number
          win?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "guild_wars_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_wars_opponent_id_fkey"
            columns: ["opponent_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
        ]
      }
      guilds: {
        Row: {
          created_at: string
          created_by: number
          description: string
          emblem: string
          entry: string
          id: string
          language: string
          losses: number
          min_level: number
          name: string
          points: number
          wins: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: number
          description?: string
          emblem?: string
          entry?: string
          id?: string
          language?: string
          losses?: number
          min_level?: number
          name: string
          points?: number
          wins?: number
        }
        Update: {
          created_at?: string
          created_by?: number
          description?: string
          emblem?: string
          entry?: string
          id?: string
          language?: string
          losses?: number
          min_level?: number
          name?: string
          points?: number
          wins?: number
        }
        Relationships: []
      }
      hero_economy_config: {
        Row: {
          id: string
          levels: NonNullable<Json>
          potions: NonNullable<Json>
          rewards: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          levels: NonNullable<Json>
          potions: NonNullable<Json>
          rewards: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          id?: string
          levels?: NonNullable<Json>
          potions?: NonNullable<Json>
          rewards?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      hero_mining_collections: {
        Row: {
          active_heroes: NonNullable<Json>
          created_at: string
          day: string
          diamonds_collected: number
          id: string
          micro_remaining: number
          request_id: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          active_heroes?: NonNullable<Json>
          created_at?: string
          day: string
          diamonds_collected: number
          id?: string
          micro_remaining: number
          request_id: string
          telegram_id: number
        }
        Update: {
          active_heroes?: NonNullable<Json>
          created_at?: string
          day?: string
          diamonds_collected?: number
          id?: string
          micro_remaining?: number
          request_id?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "hero_mining_collections_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      hero_mining_history: {
        Row: {
          created_at: string
          diamonds_delta: number
          event_type: string
          id: string
          meta: NonNullable<Json>
          micro_snapshot: number
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          diamonds_delta?: number
          event_type: string
          id?: string
          meta?: NonNullable<Json>
          micro_snapshot?: number
          telegram_id: number
        }
        Update: {
          created_at?: string
          diamonds_delta?: number
          event_type?: string
          id?: string
          meta?: NonNullable<Json>
          micro_snapshot?: number
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "hero_mining_history_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      hero_mining_state: {
        Row: {
          daily_collected_diamonds: number
          daily_day: string
          daily_mined_micro: number
          last_settled_at: string
          slots: NonNullable<Json>
          telegram_id: number
          temple_theme: string
          total_mined_diamonds: number
          uncollected_micro: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          daily_collected_diamonds?: number
          daily_day?: string
          daily_mined_micro?: number
          last_settled_at?: string
          slots?: NonNullable<Json>
          telegram_id: number
          temple_theme?: string
          total_mined_diamonds?: number
          uncollected_micro?: number
          updated_at?: string
        }
        Update: {
          daily_collected_diamonds?: number
          daily_day?: string
          daily_mined_micro?: number
          last_settled_at?: string
          slots?: NonNullable<Json>
          telegram_id?: number
          temple_theme?: string
          total_mined_diamonds?: number
          uncollected_micro?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hero_mining_state_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: true
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      hero_xp_reward_receipts: {
        Row: {
          day: string
          source: string
          source_id: string
          telegram_id: number
          xp: number
        }
        ComputedFields: never
        Insert: {
          day?: string
          source: string
          source_id: string
          telegram_id: number
          xp: number
        }
        Update: {
          day?: string
          source?: string
          source_id?: string
          telegram_id?: number
          xp?: number
        }
        Relationships: [
          {
            foreignKeyName: "hero_xp_reward_receipts_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      player_wallets: {
        Row: {
          address_display: string
          address_raw: string
          changed_at: string
          last_verified_at: string
          linked_at: string
          network: string
          status: string
          telegram_id: number
          withdrawal_locked_until: string
        }
        ComputedFields: never
        Insert: {
          address_display: string
          address_raw: string
          changed_at?: string
          last_verified_at?: string
          linked_at?: string
          network?: string
          status?: string
          telegram_id: number
          withdrawal_locked_until?: string
        }
        Update: {
          address_display?: string
          address_raw?: string
          changed_at?: string
          last_verified_at?: string
          linked_at?: string
          network?: string
          status?: string
          telegram_id?: number
          withdrawal_locked_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_wallets_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: true
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      point_currency_ledger: {
        Row: {
          balance_after: number
          counterparty: number | null
          created_at: string
          currency: string
          day: string
          delta: number
          id: string
          note: string | null
          ref: string
          source: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          balance_after: number
          counterparty?: number | null
          created_at?: string
          currency: string
          day?: string
          delta: number
          id?: string
          note?: string | null
          ref: string
          source: string
          telegram_id: number
        }
        Update: {
          balance_after?: number
          counterparty?: number | null
          created_at?: string
          currency?: string
          day?: string
          delta?: number
          id?: string
          note?: string | null
          ref?: string
          source?: string
          telegram_id?: number
        }
        Relationships: []
      }
      point_shop_offers: {
        Row: {
          active: boolean
          created_at: string
          id: string
          item_kind: string
          item_ref: string
          price: number
          quantity: number
          rotation: string
          rotation_group: string | null
          shop: string
          sort: number
          updated_at: string
          vip_required: number
          weekly_limit: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id: string
          item_kind: string
          item_ref: string
          price: number
          quantity: number
          rotation: string
          rotation_group?: string | null
          shop: string
          sort?: number
          updated_at?: string
          vip_required?: number
          weekly_limit: number
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          item_kind?: string
          item_ref?: string
          price?: number
          quantity?: number
          rotation?: string
          rotation_group?: string | null
          shop?: string
          sort?: number
          updated_at?: string
          vip_required?: number
          weekly_limit?: number
        }
        Relationships: []
      }
      point_shop_purchases: {
        Row: {
          created_at: string
          id: string
          item_kind: string
          item_ref: string
          offer_id: string
          price: number
          quantity: number
          request_id: string
          shop: string
          telegram_id: number
          vip_level: number
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_kind: string
          item_ref: string
          offer_id: string
          price: number
          quantity: number
          request_id: string
          shop: string
          telegram_id: number
          vip_level: number
          week_start: string
        }
        Update: {
          created_at?: string
          id?: string
          item_kind?: string
          item_ref?: string
          offer_id?: string
          price?: number
          quantity?: number
          request_id?: string
          shop?: string
          telegram_id?: number
          vip_level?: number
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "point_shop_purchases_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "point_shop_offers"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_pack_orders: {
        Row: {
          created_at: string
          id: string
          method: string
          pack_id: string
          paid_at: string | null
          rewards: Json | null
          stars: number
          status: string
          telegram_charge_id: string | null
          telegram_id: number
          ton_nano: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          method?: string
          pack_id: string
          paid_at?: string | null
          rewards?: Json | null
          stars: number
          status?: string
          telegram_charge_id?: string | null
          telegram_id: number
          ton_nano?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          method?: string
          pack_id?: string
          paid_at?: string | null
          rewards?: Json | null
          stars?: number
          status?: string
          telegram_charge_id?: string | null
          telegram_id?: number
          ton_nano?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "promo_pack_orders_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "promo_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_packs: {
        Row: {
          active: boolean
          created_at: string
          ends_at: string
          hero_id: string | null
          id: string
          image_url: string | null
          popup_every_hours: number
          price_stars: number
          price_ton_nano: number | null
          purchase_limit: number
          reference_value: string
          rewards: NonNullable<Json>
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          ends_at: string
          hero_id?: string | null
          id: string
          image_url?: string | null
          popup_every_hours?: number
          price_stars: number
          price_ton_nano?: number | null
          purchase_limit?: number
          reference_value?: string
          rewards?: NonNullable<Json>
          starts_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          ends_at?: string
          hero_id?: string | null
          id?: string
          image_url?: string | null
          popup_every_hours?: number
          price_stars?: number
          price_ton_nano?: number | null
          purchase_limit?: number
          reference_value?: string
          rewards?: NonNullable<Json>
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      pve_battle_history: {
        Row: {
          created_at: string
          difficulty: NonNullable<Json>
          enemy_power: number
          id: number
          mode: string
          player_power: number
          request_id: string
          rewards: NonNullable<Json>
          stage: number
          telegram_id: number
          won: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difficulty?: NonNullable<Json>
          enemy_power: number
          id?: never
          mode: string
          player_power: number
          request_id: string
          rewards?: NonNullable<Json>
          stage: number
          telegram_id: number
          won: boolean
        }
        Update: {
          created_at?: string
          difficulty?: NonNullable<Json>
          enemy_power?: number
          id?: never
          mode?: string
          player_power?: number
          request_id?: string
          rewards?: NonNullable<Json>
          stage?: number
          telegram_id?: number
          won?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pve_battle_history_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      pve_difficulty_config: {
        Row: {
          config: NonNullable<Json>
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          telegram_id: number
        }
        Update: {
          code?: string
          created_at?: string
          telegram_id?: number
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          invitee_id: number
          inviter_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invitee_id: number
          inviter_id: number
        }
        Update: {
          created_at?: string
          invitee_id?: number
          inviter_id?: number
        }
        Relationships: []
      }
      shop_admin_audit: {
        Row: {
          action: string
          actor_id: number
          after_data: Json | null
          before_data: Json | null
          created_at: string
          id: string
          product_id: string
          reason: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: number
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          product_id: string
          reason: string
          request_id: string
        }
        Update: {
          action?: string
          actor_id?: number
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          product_id?: string
          reason?: string
          request_id?: string
        }
        Relationships: []
      }
      shop_products: {
        Row: {
          active: boolean
          currency: string
          daily_limit: number | null
          deliverable: boolean
          id: string
          item_kind: string
          item_ref: string
          min_level: number
          min_stage: number
          min_tower: number
          monthly_limit: number | null
          price: number
          quantity: number
          shared_key: string | null
          shop: string
          updated_at: string
          vip_daily_step: number
          vip_required: number
          weekly_limit: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          currency: string
          daily_limit?: number | null
          deliverable?: boolean
          id: string
          item_kind: string
          item_ref: string
          min_level?: number
          min_stage?: number
          min_tower?: number
          monthly_limit?: number | null
          price: number
          quantity: number
          shared_key?: string | null
          shop: string
          updated_at?: string
          vip_daily_step?: number
          vip_required?: number
          weekly_limit?: number | null
        }
        Update: {
          active?: boolean
          currency?: string
          daily_limit?: number | null
          deliverable?: boolean
          id?: string
          item_kind?: string
          item_ref?: string
          min_level?: number
          min_stage?: number
          min_tower?: number
          monthly_limit?: number | null
          price?: number
          quantity?: number
          shared_key?: string | null
          shop?: string
          updated_at?: string
          vip_daily_step?: number
          vip_required?: number
          weekly_limit?: number | null
        }
        Relationships: []
      }
      shop_purchase_receipts: {
        Row: {
          created_at: string
          currency: string
          id: string
          item_quantity: number
          packages: number
          product_id: string
          request_id: string
          spent: number
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency: string
          id?: string
          item_quantity: number
          packages: number
          product_id: string
          request_id: string
          spent: number
          telegram_id: number
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          item_quantity?: number
          packages?: number
          product_id?: string
          request_id?: string
          spent?: number
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_purchase_receipts_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "shop_products"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_stock_baselines: {
        Row: {
          packages: number
          period_start: string
          product_id: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          packages: number
          period_start: string
          product_id: string
          telegram_id: number
        }
        Update: {
          packages?: number
          period_start?: string
          product_id?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "shop_stock_baselines_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "shop_products"
            referencedColumns: ["id"]
          },
        ]
      }
      shop_stock_resets: {
        Row: {
          reset_at: string
          stock_key: string
        }
        ComputedFields: never
        Insert: {
          reset_at?: string
          stock_key: string
        }
        Update: {
          reset_at?: string
          stock_key?: string
        }
        Relationships: []
      }
      social_mission_claims: {
        Row: {
          claimed_at: string
          mission_id: string
          reward_gold: number
          telegram_id: number
          verified_status: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          mission_id: string
          reward_gold: number
          telegram_id: number
          verified_status: string
        }
        Update: {
          claimed_at?: string
          mission_id?: string
          reward_gold?: number
          telegram_id?: number
          verified_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_mission_claims_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "social_missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_mission_claims_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      social_missions: {
        Row: {
          active: boolean
          channel_url: string
          channel_username: string
          created_at: string
          description: string
          icon_key: string
          id: string
          reward_gold: number
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          channel_url: string
          channel_username: string
          created_at?: string
          description: string
          icon_key?: string
          id: string
          reward_gold: number
          sort_order?: number
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          channel_url?: string
          channel_username?: string
          created_at?: string
          description?: string
          icon_key?: string
          id?: string
          reward_gold?: number
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      summon_batches: {
        Row: {
          cost: number
          count: number
          created_at: string
          currency: string
          mode: string
          request_id: string
          result_state: NonNullable<Json>
          results: NonNullable<Json>
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          cost: number
          count: number
          created_at?: string
          currency: string
          mode: string
          request_id: string
          result_state: NonNullable<Json>
          results: NonNullable<Json>
          telegram_id: number
        }
        Update: {
          cost?: number
          count?: number
          created_at?: string
          currency?: string
          mode?: string
          request_id?: string
          result_state?: NonNullable<Json>
          results?: NonNullable<Json>
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "summon_batches_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      summon_config: {
        Row: {
          config: NonNullable<Json>
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          id: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      summon_history: {
        Row: {
          banner: string | null
          cost: number
          created_at: string
          currency: string
          guarantee: string | null
          hero_id: string
          id: number
          mode: string
          pull_index: number
          rarity: string
          request_id: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          banner?: string | null
          cost: number
          created_at?: string
          currency: string
          guarantee?: string | null
          hero_id: string
          id?: never
          mode: string
          pull_index: number
          rarity: string
          request_id: string
          telegram_id: number
        }
        Update: {
          banner?: string | null
          cost?: number
          created_at?: string
          currency?: string
          guarantee?: string | null
          hero_id?: string
          id?: never
          mode?: string
          pull_index?: number
          rarity?: string
          request_id?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "summon_history_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      vip_audit_logs: {
        Row: {
          action: string
          actor_telegram_id: number
          after_data: Json | null
          before_data: Json | null
          created_at: string
          id: string
          note: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_telegram_id: number
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          note?: string
        }
        Update: {
          action?: string
          actor_telegram_id?: number
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          id?: string
          note?: string
        }
        Relationships: []
      }
      vip_config: {
        Row: {
          eligible_sources: string[]
          id: string
          levels: NonNullable<Json>
          updated_at: string
          updated_by: number | null
        }
        ComputedFields: never
        Insert: {
          eligible_sources?: string[]
          id?: string
          levels: NonNullable<Json>
          updated_at?: string
          updated_by?: number | null
        }
        Update: {
          eligible_sources?: string[]
          id?: string
          levels?: NonNullable<Json>
          updated_at?: string
          updated_by?: number | null
        }
        Relationships: []
      }
      vip_exp_ledger: {
        Row: {
          created_at: string
          diamonds_spent: number
          id: string
          meta: NonNullable<Json>
          request_id: string
          source: string
          telegram_id: number
          vip_exp_after: number
          vip_exp_delta: number
          vip_level_after: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          diamonds_spent: number
          id?: string
          meta?: NonNullable<Json>
          request_id: string
          source: string
          telegram_id: number
          vip_exp_after: number
          vip_exp_delta: number
          vip_level_after: number
        }
        Update: {
          created_at?: string
          diamonds_spent?: number
          id?: string
          meta?: NonNullable<Json>
          request_id?: string
          source?: string
          telegram_id?: number
          vip_exp_after?: number
          vip_exp_delta?: number
          vip_level_after?: number
        }
        Relationships: [
          {
            foreignKeyName: "vip_exp_ledger_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      vip_gift_claims: {
        Row: {
          claimed_at: string
          rewards: NonNullable<Json>
          telegram_id: number
          vip_level: number
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          rewards?: NonNullable<Json>
          telegram_id: number
          vip_level: number
        }
        Update: {
          claimed_at?: string
          rewards?: NonNullable<Json>
          telegram_id?: number
          vip_level?: number
        }
        Relationships: [
          {
            foreignKeyName: "vip_gift_claims_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      wallet_link_events: {
        Row: {
          action: string
          actor_telegram_id: number
          address_raw: string
          created_at: string
          details: NonNullable<Json>
          id: string
          previous_address_raw: string | null
          request_id: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_telegram_id: number
          address_raw: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          previous_address_raw?: string | null
          request_id: string
          telegram_id: number
        }
        Update: {
          action?: string
          actor_telegram_id?: number
          address_raw?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          previous_address_raw?: string | null
          request_id?: string
          telegram_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "wallet_link_events_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      wallet_proof_challenges: {
        Row: {
          consumed_at: string | null
          created_at: string
          domain: string
          expires_at: string
          payload: string
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          domain: string
          expires_at: string
          payload: string
          telegram_id: number
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          domain?: string
          expires_at?: string
          payload?: string
          telegram_id?: number
        }
        Relationships: []
      }
      wallet_transactions: {
        Row: {
          address_review_reason: string | null
          address_valid: boolean
          admin_note: string | null
          created_at: string
          destination: string | null
          error: string | null
          fee_nano: number
          gems: number
          gross_nano: number
          id: string
          kind: string
          net_nano: number
          network: string
          paid_at: string | null
          proof_verified_at: string | null
          reference: string
          request_id: string
          request_number: number
          reviewed_at: string | null
          reviewed_by: number | null
          send_seqno: number | null
          send_valid_until: string | null
          status: string
          telegram_id: number
          tx_hash: string | null
          updated_at: string
          verification_details: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          address_review_reason?: string | null
          address_valid?: boolean
          admin_note?: string | null
          created_at?: string
          destination?: string | null
          error?: string | null
          fee_nano?: number
          gems: number
          gross_nano: number
          id?: string
          kind: string
          net_nano: number
          network?: string
          paid_at?: string | null
          proof_verified_at?: string | null
          reference: string
          request_id: string
          request_number?: number
          reviewed_at?: string | null
          reviewed_by?: number | null
          send_seqno?: number | null
          send_valid_until?: string | null
          status?: string
          telegram_id: number
          tx_hash?: string | null
          updated_at?: string
          verification_details?: NonNullable<Json>
        }
        Update: {
          address_review_reason?: string | null
          address_valid?: boolean
          admin_note?: string | null
          created_at?: string
          destination?: string | null
          error?: string | null
          fee_nano?: number
          gems?: number
          gross_nano?: number
          id?: string
          kind?: string
          net_nano?: number
          network?: string
          paid_at?: string | null
          proof_verified_at?: string | null
          reference?: string
          request_id?: string
          request_number?: number
          reviewed_at?: string | null
          reviewed_by?: number | null
          send_seqno?: number | null
          send_valid_until?: string | null
          status?: string
          telegram_id?: number
          tx_hash?: string | null
          updated_at?: string
          verification_details?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_telegram_id_fkey"
            columns: ["telegram_id"]
            isOneToOne: false
            referencedRelation: "game_saves"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      wallet_withdrawal_events: {
        Row: {
          action: string
          actor_telegram_id: number
          created_at: string
          details: NonNullable<Json>
          from_status: string | null
          id: string
          to_status: string
          transaction_id: string
          tx_hash: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_telegram_id: number
          created_at?: string
          details?: NonNullable<Json>
          from_status?: string | null
          id?: string
          to_status: string
          transaction_id: string
          tx_hash?: string | null
        }
        Update: {
          action?: string
          actor_telegram_id?: number
          created_at?: string
          details?: NonNullable<Json>
          from_status?: string | null
          id?: string
          to_status?: string
          transaction_id?: string
          tx_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wallet_withdrawal_events_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "wallet_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      point_economy_daily: {
        Row: {
          consumed: number | null
          currency: string | null
          day: string | null
          flagged: number | null
          generated: number | null
          players: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_get_arena_metrics: { Args: { p_actor_id: number }; Returns: Json }
      admin_review_suspicious_flag: {
        Args: { p_actor_id: number; p_flag_id: string; p_status: string }
        Returns: Json
      }
      admin_toggle_social_mission: {
        Args: { p_active: boolean; p_actor_id: number; p_id: string }
        Returns: Json
      }
      admin_update_arena_config: {
        Args: { p_actor_id: number; p_patch: Json }
        Returns: Json
      }
      admin_update_diamond_config: {
        Args: { p_actor_id: number; p_patch: Json }
        Returns: Json
      }
      admin_upsert_social_mission: {
        Args: {
          p_active?: boolean
          p_actor_id: number
          p_channel_url: string
          p_channel_username: string
          p_description: string
          p_icon_key?: string
          p_id: string
          p_reward_gold: number
          p_sort_order?: number
          p_title: string
        }
        Returns: Json
      }
      arena_attempt_purchase_cost: {
        Args: { p_purchase_index: number }
        Returns: number
      }
      arena_credit_special_honor: {
        Args: {
          p_amount: number
          p_ref: string
          p_source: string
          p_telegram_id: number
        }
        Returns: number
      }
      arena_daily_attempt_limit: { Args: { p_vip: number }; Returns: number }
      arena_daily_purchase_limit: { Args: { p_vip: number }; Returns: number }
      arena_elo_delta: {
        Args: {
          p_attacker_rating: number
          p_attacker_win: boolean
          p_defender_rating: number
          p_k?: number
        }
        Returns: number
      }
      arena_ensure_active_season: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          duration_days: number
          ends_at: string
          finalized_at: string | null
          id: string
          name: string
          reset_ratio: number
          season_number: number
          started_at: string
          status: string
        }
        SetofOptions: {
          from: "*"
          to: "arena_seasons"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      arena_league_for_rating: {
        Args: { p_leagues: Json; p_rating: number }
        Returns: Json
      }
      arena_league_order: { Args: { p_league: string }; Returns: number }
      arena_rating_delta: {
        Args: {
          p_attacker_rating: number
          p_attacker_win: boolean
          p_defender_rating: number
          p_same_opponent_today: number
        }
        Returns: number
      }
      arena_supreme_title_for_rank: {
        Args: { p_rank: number }
        Returns: string
      }
      ascend_hero_stars: {
        Args: {
          p_base_hero: Json
          p_expected_stars: number
          p_hero_id: string
          p_request_id: string
          p_telegram_id: number
        }
        Returns: Json
      }
      award_hero_potions: {
        Args: {
          p_activity: string
          p_id: string
          p_participation: number
          p_source: string
          p_tier: number
          p_user: number
        }
        Returns: number
      }
      buy_arena_attempt: {
        Args: { p_request_id: string; p_telegram_id: number }
        Returns: Json
      }
      claim_ambassador_daily: { Args: { p_telegram_id: number }; Returns: Json }
      claim_arena_season_reward: {
        Args: {
          p_request_id: string
          p_season_id: string
          p_telegram_id: number
        }
        Returns: Json
      }
      claim_referral: {
        Args: { p_code: string; p_invitee: number }
        Returns: string
      }
      claim_social_mission: {
        Args: {
          p_mission_id: string
          p_telegram_id: number
          p_verified_status: string
        }
        Returns: Json
      }
      create_guild_paid: {
        Args: {
          p_description: string
          p_emblem: string
          p_entry: string
          p_expected_cost: number
          p_language: string
          p_min_level: number
          p_name: string
          p_player_name: string
          p_request_id: string
          p_telegram_id: number
        }
        Returns: Json
      }
      finalize_arena_season: {
        Args: { p_actor_id?: number; p_force?: boolean }
        Returns: Json
      }
      friendship_action: {
        Args: { p_action: string; p_target?: number; p_user: number }
        Returns: Json
      }
      friendship_summon: {
        Args: {
          p_count: number
          p_heroes: Json
          p_request: string
          p_user: number
        }
        Returns: Json
      }
      get_arena_attempt_status: {
        Args: { p_telegram_id: number }
        Returns: Json
      }
      get_diamond_economy_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_perf_telemetry_summary: { Args: { p_days?: number }; Returns: Json }
      is_admin_telegram_user: {
        Args: { p_telegram_id: number }
        Returns: boolean
      }
      log_economy_request_and_monitor: {
        Args: { p_action: string; p_meta?: Json; p_telegram_id: number }
        Returns: undefined
      }
      mining_collect: {
        Args: {
          p_rarity_updates?: Json
          p_request_id: string
          p_telegram_id: number
        }
        Returns: Json
      }
      mining_get_status: {
        Args: { p_rarity_updates?: Json; p_telegram_id: number }
        Returns: Json
      }
      mining_set_slot: {
        Args: {
          p_effective_rarity: string
          p_hero_id: string
          p_hero_level: number
          p_rarity_updates?: Json
          p_slot: number
          p_telegram_id: number
        }
        Returns: Json
      }
      mining_set_temple_theme: {
        Args: { p_telegram_id: number; p_theme: string }
        Returns: Json
      }
      mining_settle_locked: {
        Args: { p_rarity_updates?: Json; p_telegram_id: number }
        Returns: {
          daily_collected_diamonds: number
          daily_day: string
          daily_mined_micro: number
          last_settled_at: string
          slots: NonNullable<Json>
          telegram_id: number
          temple_theme: string
          total_mined_diamonds: number
          uncollected_micro: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "hero_mining_state"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      point_award: {
        Args: {
          p_amount: number
          p_counterparty?: number
          p_currency: string
          p_ref: string
          p_source: string
          p_telegram_id: number
        }
        Returns: Json
      }
      point_balance: {
        Args: { p_currency: string; p_data: Json }
        Returns: number
      }
      point_save_vip: { Args: { p_data: Json }; Returns: number }
      point_shop_offer_visible: {
        Args: { p_now: string; p_offer_id: string }
        Returns: boolean
      }
      point_shop_purchase: {
        Args: {
          p_offer_id: string
          p_request_id: string
          p_telegram_id: number
        }
        Returns: Json
      }
      point_utc_day: { Args: { p_now: string }; Returns: number }
      point_week_start: { Args: { p_now: string }; Returns: string }
      point_with_balance: {
        Args: { p_balance: number; p_currency: string; p_data: Json }
        Returns: Json
      }
      promo_pack_create_order: {
        Args: { p_pack_id: string; p_telegram_id: number }
        Returns: Json
      }
      promo_pack_deliver: {
        Args: {
          p_charge: string
          p_order: string
          p_stars: number
          p_telegram_id: number
        }
        Returns: string
      }
      promo_pack_precheck: {
        Args: { p_order: string; p_stars: number; p_telegram_id: number }
        Returns: boolean
      }
      purchase_market_offer: {
        Args: {
          p_offer_id: string
          p_quantity: number
          p_request_id: string
          p_telegram_id: number
        }
        Returns: Json
      }
      record_arena_battle: {
        Args: {
          p_attacker_id: number
          p_attacker_name: string
          p_attacker_win: boolean
          p_defender_id: number
          p_defender_name: string
          p_request_id: string
          p_seed: number
        }
        Returns: Json
      }
      record_campaign_milestone: {
        Args: { p_request_id: string; p_stage: number; p_telegram_id: number }
        Returns: Json
      }
      record_diamond_accounting: {
        Args: {
          p_amount: number
          p_bucket: string
          p_meta?: Json
          p_request_id: string
          p_source: string
          p_telegram_id: number
        }
        Returns: boolean
      }
      record_guild_boss_hit: {
        Args: { p_damage: number; p_telegram_id: number }
        Returns: Json
      }
      record_guild_boss_hit_with_xp: {
        Args: {
          p_damage: number
          p_participation: number
          p_telegram_id: number
        }
        Returns: Json
      }
      record_guild_war: {
        Args: { p_opponent: string; p_telegram_id: number; p_win: boolean }
        Returns: Json
      }
      record_guild_war_with_xp: {
        Args: {
          p_opponent: string
          p_participation: number
          p_telegram_id: number
          p_win: boolean
        }
        Returns: Json
      }
      set_temple_resonance: {
        Args: {
          p_hero_ids: string[]
          p_team_ids: string[]
          p_telegram_id: number
        }
        Returns: Json
      }
      shop_admin_metrics: { Args: { p_actor: number }; Returns: Json }
      shop_admin_mutate: {
        Args: {
          p_actor: number
          p_patch: Json
          p_product: string
          p_reason: string
          p_request: string
          p_reset: boolean
        }
        Returns: Json
      }
      shop_daily_limit: {
        Args: { p_id: string; p_vip: number }
        Returns: number
      }
      shop_player_view: { Args: { p_user?: number }; Returns: Json }
      shop_purchase: {
        Args: {
          p_packages: number
          p_product_id: string
          p_request_id: string
          p_telegram_id: number
        }
        Returns: Json
      }
      shop_stock_used: {
        Args: {
          p_now: string
          p_product: string
          p_start: string
          p_user: number
        }
        Returns: number
      }
      summon_commit: {
        Args: {
          p_cost: number
          p_count: number
          p_currency: string
          p_expected_updated_at: string
          p_mode: string
          p_next_state: Json
          p_pity: Json
          p_request: string
          p_results: Json
          p_user: number
        }
        Returns: Json
      }
      vip_claim_gift: {
        Args: { p_telegram_id: number; p_vip_level: number }
        Returns: Json
      }
      vip_direct_purchase: {
        Args: {
          p_request_id: string
          p_target_level: number
          p_telegram_id: number
        }
        Returns: Json
      }
      vip_extra_dungeon_attempts: { Args: { p_vip: number }; Returns: number }
      vip_level_for_exp: { Args: { p_exp: number }; Returns: number }
      vip_required_exp: { Args: { p_level: number }; Returns: number }
      wallet_admin_metrics: { Args: Record<PropertyKey, never>; Returns: Json }
      wallet_admin_withdrawal_action: {
        Args: {
          p_action: string
          p_actor: number
          p_id: string
          p_note?: string
          p_tx_hash?: string
        }
        Returns: Json
      }
      wallet_authorized_address: {
        Args: { p_telegram_id: number }
        Returns: Json
      }
      wallet_claim_send: {
        Args: { p_id: string; p_seqno: number; p_valid_until: string }
        Returns: boolean
      }
      wallet_confirm_deposit: {
        Args: {
          p_received_nano: number
          p_reference: string
          p_tx_hash: string
        }
        Returns: Json
      }
      wallet_consume_proof: {
        Args: { p_payload: string; p_telegram_id: number }
        Returns: boolean
      }
      wallet_fail_withdrawal: {
        Args: { p_error: string; p_id: string }
        Returns: undefined
      }
      wallet_link_wallet: {
        Args: {
          p_address_display: string
          p_address_raw: string
          p_proof_payload: string
          p_request_id: string
          p_telegram_id: number
        }
        Returns: Json
      }
      wallet_normalize_destination: {
        Args: {
          p_id: string
          p_new: string
          p_old: string
          p_reason: string
          p_valid: boolean
        }
        Returns: undefined
      }
      wallet_request_withdrawal:
        | {
            Args: {
              p_destination: string
              p_gems: number
              p_reference: string
              p_request_id: string
              p_telegram_id: number
            }
            Returns: Json
          }
        | {
            Args: {
              p_destination: string
              p_gems: number
              p_proof_payload: string
              p_reference: string
              p_request_id: string
              p_telegram_id: number
            }
            Returns: Json
          }
      wallet_session_status: {
        Args: { p_session_raw?: string; p_telegram_id: number }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
