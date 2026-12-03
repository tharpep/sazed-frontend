import { ChatColumn } from "../cardFixture";
import { chatCardsReal } from "@/mock/chatCardSamples";

export default function Mock() {
  return <ChatColumn blocks={chatCardsReal} />;
}
