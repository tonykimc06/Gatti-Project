import { useCallback, useEffect, useState } from "react";

import { supabase } from "@/lib/supabase";
import {
  listPromiseMessages,
  sendPromiseMessage,
  subscribeToPromiseMessages,
} from "@/services/gattiApi";

import type { Database } from "@/lib/supabaseTypes";

type PromiseMessage = Database["public"]["Tables"]["messages"]["Row"];

export function usePromiseMessages(promiseId: string | null) {
  const [messages, setMessages] = useState<PromiseMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!promiseId) {
      setMessages([]);
      return;
    }

    setIsLoading(true);

    try {
      setMessages(await listPromiseMessages(promiseId));
    } finally {
      setIsLoading(false);
    }
  }, [promiseId]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    if (!promiseId) return;

    const channel = subscribeToPromiseMessages(promiseId, reload);

    return () => {
      supabase.removeChannel(channel);
    };
  }, [promiseId, reload]);

  const sendMessage = useCallback(
    (body: string) => {
      if (!promiseId) throw new Error("No promise selected.");
      return sendPromiseMessage({ promiseId, body });
    },
    [promiseId],
  );

  return {
    messages,
    isLoading,
    reload,
    sendMessage,
  };
}
