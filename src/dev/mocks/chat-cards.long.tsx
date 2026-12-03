import { ChatColumn } from "../cardFixture";
import { chatCardsLong } from "@/mock/chatCardSamples";

export default function Mock() {
  return <ChatColumn blocks={chatCardsLong} />;
}
