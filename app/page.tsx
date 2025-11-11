import { AgentChat } from "@/components/agent-chat";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "스파르타클럽 강의 검색",
  description: "AI로 찾는 나에게 딱 맞는 스파르타클럽 강의",
};

export default function Home() {
  return (
    <div className="flex flex-col size-full items-center">
      <AgentChat />
    </div>
  );
}
