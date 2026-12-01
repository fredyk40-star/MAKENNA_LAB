import { getDiscoveryExpeditionById } from "@/constants/discovery-catalog";
import { DISCOVERY_WORLD_TOPICS } from "@/constants/discovery-world";

export function isCorrectDiscoveryAnswer(topicId: string, answer: string): boolean {
  const topic = DISCOVERY_WORLD_TOPICS.find((item) => item.id === topicId);
  if (topic) {
    return topic.question.answer === answer;
  }

  const expedition = getDiscoveryExpeditionById(topicId);
  return expedition?.question.answer === answer;
}
