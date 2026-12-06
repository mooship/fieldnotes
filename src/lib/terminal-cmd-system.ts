import { bannerLines, cowsayLines, fortune, rainFrames } from "./terminal-art";
import {
  type CommandContext,
  type CommandResult,
  done,
  fail,
  finish,
  type Handler,
  splitFlags,
  usage,
} from "./terminal-cmd";
import { fileCommands } from "./terminal-cmd-files";
import { COMMANDS, findCommand, GROUPS } from "./terminal-commands";
import { blank, type Line, plain, seg } from "./terminal-output";
import { petal } from "./terminal-petal";
import { HOSTNAME, setVariable } from "./terminal-session";
import { formatDateTime, formatDuration } from "./terminal-time";

const RAIN_ROWS = 6;
const RAIN_FRAMES = 15;
const RAIN_INTERVAL_MS = 200;
const KERNEL = "6.4.2-drizzle";
const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

function help(): CommandResult {
  const lines: Line[] = [];
  for (const group of GROUPS) {
    lines.push([seg(group, "accent")]);
    for (const command of COMMANDS.filter((item) => item.group === group)) {
      lines.push([
        seg(`  ${command.name.padEnd(9)}`, "key"),
        seg(command.summary),
      ]);
    }
    lines.push(blank());
  }
  lines.push([
    seg(
      "Tab completes, Up and Down walk your history, man <command> explains.",
      "dim"
    ),
  ]);
  lines.push([
    seg("~/notes is yours to write in, try: echo hi > ~/notes/a.txt", "dim"),
  ]);
  lines.push([
    seg("There are other things to type, if you know your games.", "dim"),
  ]);
  return done(lines);
}

function man({ args }: CommandContext): CommandResult {
  if (args.length === 0) {
    return done([plain("What manual page do you want? Try man ls.")]);
  }
  const command = findCommand(args[0].toLowerCase());
  if (!command) {
    return fail(`No manual entry for ${args[0].toLowerCase()}`);
  }
  return done([
    [seg("NAME", "accent")],
    plain(`  ${command.name} - ${command.summary}`),
    blank(),
    [seg("USAGE", "accent")],
    [seg(`  ${command.usage}`, "key")],
    blank(),
    [seg("DESCRIPTION", "accent")],
    ...command.details.map((detail) => plain(`  ${detail}`)),
  ]);
}

const uptimeText = ({ env }: CommandContext) =>
  formatDuration(env.now - env.startedAt);

function neofetch(c: CommandContext): CommandResult {
  return done(
    bannerLines({
      uptime: uptimeText(c),
      programs: c.ctx.windows.length,
      posts: c.ctx.posts.length,
      columns: c.env.columns,
    })
  );
}

function sound({ args }: CommandContext): CommandResult {
  const choice = args.join(" ").toLowerCase();
  if (choice === "on" || choice === "off") {
    return done([plain(`Sound ${choice}.`)], {
      type: "sound",
      enabled: choice === "on",
    });
  }
  return usage("Usage: sound on|off");
}

function rain({ env }: CommandContext): CommandResult {
  if (env.reducedMotion) {
    return done([
      plain("No rain: your system asks for less motion. Imagine it falling."),
    ]);
  }
  return done([], {
    type: "animate",
    frames: rainFrames({
      columns: env.columns,
      rows: RAIN_ROWS,
      count: RAIN_FRAMES,
      seed: env.seed,
    }),
    intervalMs: RAIN_INTERVAL_MS,
    done: [plain("The rain eases.")],
  });
}

function petalCommand({ args, ctx }: CommandContext): CommandResult {
  const result = petal(args, ctx);
  return done(result.lines, result.action);
}

function sudo(c: CommandContext): CommandResult {
  if (c.args[0]?.toLowerCase() !== "rm") {
    return done([plain("Nice try. This incident will be reported to nobody.")]);
  }
  return fileCommands.rm({ ...c, args: c.args.slice(1), sudo: true });
}

function aliasCommand({ args, session }: CommandContext): CommandResult {
  const { aliases } = session;
  const show = (name: string): Line =>
    plain(`alias ${name}='${aliases[name]}'`);
  if (args.length === 0) {
    return done(Object.keys(aliases).sort().map(show));
  }
  const out: Line[] = [];
  const err: string[] = [];
  for (const arg of args) {
    const equals = arg.indexOf("=");
    const name = equals === -1 ? arg : arg.slice(0, equals);
    if (!/^[A-Za-z0-9_.-]+$/.test(name)) {
      err.push(`alias: ${arg}: invalid alias name`);
    } else if (equals !== -1) {
      aliases[name] = arg.slice(equals + 1);
    } else if (Object.hasOwn(aliases, name)) {
      out.push(show(name));
    } else {
      err.push(`alias: ${name}: not found`);
    }
  }
  return finish(out, err);
}

function unalias({ args, session }: CommandContext): CommandResult {
  if (args.length === 0) {
    return usage("unalias: usage: unalias [-a] name [name ...]");
  }
  if (args[0] === "-a") {
    session.aliases = {};
    return done();
  }
  const err: string[] = [];
  for (const name of args) {
    if (Object.hasOwn(session.aliases, name)) {
      delete session.aliases[name];
    } else {
      err.push(`unalias: ${name}: not found`);
    }
  }
  return finish([], err);
}

const sorted = (vars: Record<string, string>) => Object.keys(vars).sort();

function exportCommand({ args, session }: CommandContext): CommandResult {
  if (args.length === 0) {
    return done(
      sorted(session.vars).map((name) =>
        plain(`declare -x ${name}="${session.vars[name]}"`)
      )
    );
  }
  const err: string[] = [];
  for (const arg of args) {
    const equals = arg.indexOf("=");
    const name = equals === -1 ? arg : arg.slice(0, equals);
    if (!IDENTIFIER.test(name)) {
      err.push(`export: '${arg}': not a valid identifier`);
    } else if (equals !== -1) {
      const refusal = setVariable(session.vars, name, arg.slice(equals + 1));
      if (refusal) {
        err.push(`export: ${name}: ${refusal}`);
      }
    } else if (!Object.hasOwn(session.vars, name)) {
      setVariable(session.vars, name, "");
    }
  }
  return finish([], err);
}

function unset({ args, session }: CommandContext): CommandResult {
  const err: string[] = [];
  for (const name of args) {
    if (IDENTIFIER.test(name)) {
      delete session.vars[name];
    } else {
      err.push(`unset: '${name}': not a valid identifier`);
    }
  }
  return finish([], err);
}

function env({ session }: CommandContext): CommandResult {
  return done(
    sorted(session.vars).map((name) => plain(`${name}=${session.vars[name]}`))
  );
}

function printenv(c: CommandContext): CommandResult {
  const [name] = c.args;
  if (name === undefined) {
    return env(c);
  }
  return Object.hasOwn(c.session.vars, name)
    ? done([plain(c.session.vars[name])])
    : { out: [], err: [], status: 1 };
}

function kindOf(name: string, c: CommandContext) {
  if (Object.hasOwn(c.session.aliases, name)) {
    return { kind: "alias" as const, value: c.session.aliases[name] };
  }
  const command = findCommand(name);
  if (command) {
    return { kind: command.builtin ? ("builtin" as const) : ("file" as const) };
  }
  return undefined;
}

function which(c: CommandContext): CommandResult {
  if (c.args.length === 0) {
    return usage("Usage: which <command...>");
  }
  const out: Line[] = [];
  const err: string[] = [];
  for (const name of c.args) {
    const found = kindOf(name, c);
    if (found?.kind === "alias") {
      out.push(plain(`alias ${name}='${found.value}'`));
    } else if (found?.kind === "builtin") {
      out.push(plain(`${name}: shell built-in command`));
    } else if (found) {
      out.push(plain(`/usr/bin/${name}`));
    } else {
      err.push(`which: no ${name} in (${c.session.vars.PATH})`);
    }
  }
  return finish(out, err);
}

function type(c: CommandContext): CommandResult {
  if (c.args.length === 0) {
    return usage("Usage: type <command...>");
  }
  const out: Line[] = [];
  const err: string[] = [];
  for (const name of c.args) {
    const found = kindOf(name, c);
    if (found?.kind === "alias") {
      out.push(plain(`${name} is aliased to '${found.value}'`));
    } else if (found?.kind === "builtin") {
      out.push(plain(`${name} is a shell builtin`));
    } else if (found) {
      out.push(plain(`${name} is /usr/bin/${name}`));
    } else {
      err.push(`type: ${name}: not found`);
    }
  }
  return finish(out, err);
}

function uname({ args }: CommandContext): CommandResult {
  const { flags } = splitFlags(args);
  const all = flags.has("a");
  const parts = [
    ...(all || flags.has("s") || flags.size === 0 ? ["Petrichor"] : []),
    ...(all || flags.has("n") ? [HOSTNAME] : []),
    ...(all || flags.has("r") ? [KERNEL] : []),
    ...(all ? ["#1 SMP PREEMPT Sat Dec 5 2026"] : []),
    ...(all || flags.has("m") ? ["x86_64"] : []),
    ...(all ? ["Petrichor"] : []),
  ];
  return done([plain(parts.join(" "))]);
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", HOSTNAME]);

function ping({ args }: CommandContext): CommandResult {
  const host = args.findLast(
    (arg, index) => !arg.startsWith("-") && args[index - 1] !== "-c"
  );
  if (host === undefined) {
    return usage("Usage: ping <host>");
  }
  if (LOCAL_HOSTS.has(host)) {
    return done([
      plain(`PING ${host} (127.0.0.1): 56 data bytes`),
      ...[0, 1, 2].map((n) =>
        plain(
          `64 bytes from 127.0.0.1: icmp_seq=${n} ttl=64 time=0.0${4 + n} ms`
        )
      ),
      blank(),
      plain(`--- ${host} ping statistics ---`),
      plain("3 packets transmitted, 3 packets received, 0.0% packet loss"),
    ]);
  }
  return {
    out: [
      plain(`PING ${host} (10.0.0.1): 56 data bytes`),
      plain("Request timeout for icmp_seq 0"),
      blank(),
      plain(`--- ${host} ping statistics ---`),
      plain("1 packets transmitted, 0 packets received, 100.0% packet loss"),
      [
        seg(
          "This is a website. The network stops at the page, but the rain carries on.",
          "dim"
        ),
      ],
    ],
    err: [],
    status: 1,
  };
}

export const systemCommands: Record<string, Handler> = {
  help,
  man,
  whoami: () =>
    done([
      plain("visitor, which is you."),
      plain("This place belongs to Timothy Brits, software developer."),
    ]),
  about: () =>
    done([
      plain("Timothy Brits is a software developer in Pretoria, South Africa."),
      plain("Try `ls writing` or `open now`."),
    ]),
  neofetch,
  fetch: neofetch,
  date: ({ env: clock }) => done([plain(formatDateTime(clock.now))]),
  uptime: (c) => done([plain(`up ${uptimeText(c)}`)]),
  history: ({ session }) =>
    done(
      session.history.map((entry, index) => [
        seg(`${String(index + 1).padStart(4)}  `, "dim"),
        seg(entry),
      ])
    ),
  echo: ({ args }) => {
    const quiet = args[0] === "-n";
    const text = (quiet ? args.slice(1) : args).join(" ");
    return done(quiet && text === "" ? [] : [plain(text)]);
  },
  clear: () => done([], { type: "clear" }),
  exit: () => done([plain("logout")], { type: "exit" }),
  sound,
  fortune: ({ env: clock }) => done([plain(fortune(clock.seed))]),
  cowsay: ({ args, env: clock }) =>
    done(cowsayLines(args.join(" "), clock.columns)),
  rain,
  petal: petalCommand,
  sudo,
  alias: aliasCommand,
  unalias,
  export: exportCommand,
  unset,
  env,
  printenv,
  which,
  type,
  hostname: () => done([plain(HOSTNAME)]),
  uname,
  ping,
};
