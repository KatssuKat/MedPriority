import { createFileRoute } from "@tanstack/react-router";
import { AdminAnalytics } from "@/components/AdminAnalytics";

export const Route = createFileRoute("/admin")({
  component: AdminAnalytics,
});
