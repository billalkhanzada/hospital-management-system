import { getServers, Resolver } from "node:dns/promises";
import { connect } from "node:net";
import { senderAddress } from "../queues/mail.js";
import { env } from "../config/env.js";
import { isPrivateAddress } from "./network.js";

// EXISTS: the mail server accepts this mailbox. UNSURE: the domain receives email, but its server does not say more.
export type EmailCheck = { result: "EXISTS" | "UNSURE" | "MISSING"; message: string };

const STEP_MS = 6000;
const resolver = new Resolver({ timeout: 3000, tries: 2 });
// On some Windows computers Node cannot read the name servers and asks this computer, where nothing answers.
if (getServers().every((server) => server.startsWith("127."))) resolver.setServers(["8.8.8.8", "1.1.1.1"]);

const missing = (message: string): EmailCheck => ({ result: "MISSING", message });
const unsure = (message: string): EmailCheck => ({ result: "UNSURE", message });
const codeOf = (error: unknown): string => (error as NodeJS.ErrnoException).code ?? "";

// Finds the mail servers of a domain, best first. An empty list means that it receives no email.
const findMailServers = async (domain: string): Promise<string[]> => {
  try {
    const records = await resolver.resolveMx(domain);
    return records.sort((a, b) => a.priority - b.priority).map((record) => record.exchange).filter((name) => name && name !== ".");
  } catch (error) {
    if (codeOf(error) === "ENOTFOUND") return [];
    if (codeOf(error) !== "ENODATA") throw error;
    // Without a mail record, email goes to the address of the domain itself.
    return resolver.resolve4(domain).then(() => [domain], () => []);
  }
};

type Reply = { code: number; text: string };

// Asks a mail server whether a mailbox exists. It stops before any email is sent.
const askServer = (address: string, email: string): Promise<Reply | null> =>
  new Promise((done) => {
    const steps = [`EHLO ${new URL(env.WEB_ORIGIN).hostname}`, `MAIL FROM:<${senderAddress}>`, `RCPT TO:<${email}>`];
    const socket = connect(25, address);
    let received = "";
    const finish = (reply: Reply | null): void => { done(reply); socket.end("QUIT\r\n"); socket.destroySoon(); };
    socket.setTimeout(STEP_MS, () => { done(null); socket.destroy(); });
    socket.on("error", () => done(null));
    socket.on("close", () => done(null));
    socket.on("data", (part) => {
      received += part.toString("latin1");
      // The last line of an answer has a space after its number.
      const last = /^(\d{3}) .*\r?\n$/m.exec(received);
      if (!last || !received.endsWith("\n")) return;
      const reply = { code: Number(last[1]), text: received };
      received = "";
      const next = steps.shift();
      if (!next) return finish(reply);
      if (reply.code >= 400) return finish(null);
      socket.write(`${next}\r\n`);
    });
  });

// Only these answers are about the mailbox. Others, such as a blocked sender, say nothing about it.
const NO_MAILBOX = /5\.1\.1\b|5\.1\.10\b|5\.5\.0 .*mailbox unavailable|user unknown|unknown user|no such (user|mailbox|recipient)|does not exist|user not found|recipient not found|invalid recipient|mailbox not found/i;

// Checks the domain and then the mailbox itself on its own mail server.
export const checkEmail = async (email: string): Promise<EmailCheck> => {
  const domain = email.split("@")[1] ?? "";
  // The .test ending is reserved for tests and never exists on the internet.
  if (!env.isProduction && domain.endsWith(".test")) return unsure("This is a test address. It is accepted on this computer only.");
  try {
    const servers = await findMailServers(domain);
    const server = servers[0];
    if (!server) return missing("This domain cannot receive email. Check the part after the @.");
    const address = (await resolver.resolve4(server).catch(() => [])).find((item) => !isPrivateAddress(item));
    const reply = address ? await askServer(address, email) : null;
    if (reply && reply.code >= 200 && reply.code < 300) return { result: "EXISTS", message: "This mailbox exists." };
    if (reply && reply.code >= 550 && NO_MAILBOX.test(reply.text)) return missing("This mailbox does not exist. Check the spelling.");
    return unsure("The domain receives email, but its server did not confirm the mailbox. Check the spelling once more.");
  } catch {
    return unsure("The address could not be checked right now. Check the spelling once more.");
  }
};
