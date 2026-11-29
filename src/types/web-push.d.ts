declare module "web-push" {
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  export function sendNotification(
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    payload?: string | Buffer,
    options?: { TTL?: number },
  ): Promise<unknown>;
  export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
  export const supportedContentEncodings: string[];
  export class WebPushError extends Error {
    statusCode?: number;
  }
}
