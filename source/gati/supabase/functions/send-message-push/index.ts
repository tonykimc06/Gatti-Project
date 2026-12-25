// @ts-nocheck
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.46.1";

type RequestBody = {
  messageId?: string;
  promiseId?: string;
};

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { messageId, promiseId } = (await req.json()) as RequestBody;

    if (!messageId || !promiseId) {
      return new Response(
        JSON.stringify({ error: "messageId and promiseId required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Missing Supabase env" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: message, error: messageError } = await supabase
      .from("messages")
      .select("id,promise_id,sender_id,body,event_card")
      .eq("id", messageId)
      .eq("promise_id", promiseId)
      .single();

    if (messageError) throw messageError;

    const { data: promise, error: promiseError } = await supabase
      .from("promises")
      .select("id,title")
      .eq("id", promiseId)
      .single();

    if (promiseError) throw promiseError;

    const { data: participants, error: participantsError } = await supabase
      .from("promise_participants")
      .select("user_id")
      .eq("promise_id", promiseId)
      .neq("user_id", message.sender_id);

    if (participantsError) throw participantsError;

    const recipientIds = participants.map((participant) => participant.user_id);

    if (recipientIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: tokens, error: tokensError } = await supabase
      .from("device_push_tokens")
      .select("token,user_id")
      .in("user_id", recipientIds);

    if (tokensError) throw tokensError;

    const title = promise.title ? `Gati · ${promise.title}` : "Gati";
    const body =
      message.body ??
      (message.event_card && typeof message.event_card === "object"
        ? "새 약속 알림이 도착했어요."
        : "새 메세지가 도착했어요.");

    await supabase.from("notifications").insert(
      recipientIds.map((userId) => ({
        user_id: userId,
        promise_id: promiseId,
        title,
        body,
      })),
    );

    const expoMessages = tokens.map(({ token }) => ({
      to: token,
      sound: "default",
      title,
      body,
      data: {
        promiseId,
        messageId,
      },
    }));

    if (expoMessages.length > 0) {
      await fetch("https://exp.host/--/api/v2/push/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(expoMessages),
      });
    }

    return new Response(JSON.stringify({ sent: expoMessages.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
