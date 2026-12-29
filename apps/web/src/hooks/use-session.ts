"use client";

import { useQuery } from "@tanstack/react-query";

import { ApiError, apiRequest } from "@/lib/api-client";
import type { AuthMe } from "@/types/api";

/** `data` is null when nobody is signed in. Guests have a session too. */
export const useSession = () =>
  useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      try {
        return await apiRequest<AuthMe>("/auth/me");
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          return null;
        }

        throw error;
      }
    },
    retry: false,
  });
