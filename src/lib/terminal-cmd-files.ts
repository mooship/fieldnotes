import {
  type CommandContext,
  type CommandResult,
  changeDir,
  done,
  fail,
  finish,
  type Handler,
  splitFlags,
  splitText,
  usage,
  vfsMessage,
} from "./terminal-cmd";
import { globMatch } from "./terminal-expand";
import {
  absolutePath,
  canonicalSegments,
  cwdSegments,
  type FsNode,
  fileText,
  findNode,
  listEntries,
  listNode,
  lookup,
  nodeStyle,
  resolvePath,
  segmentsToCwd,
  treeLines,
} from "./terminal-fs";
import { blank, type Line, plain, seg } from "./terminal-output";
import { isWipeCommand, parseRmArgs, rm, sudoLines } from "./terminal-rm";
import type { TerminalAction } from "./terminal-session";
import {
  copyTree,
  isWritable,
  makeDir,
  moveNode,
  remove,
  touch,
  type VfsError,
} from "./terminal-vfs";

function cd({ args, session, root }: CommandContext): CommandResult {
  if (args.length > 1) {
    return fail("cd: too many arguments");
  }
  const target = args[0] ?? "~";
  const back = target === "-";
  if (back && session.oldCwd === undefined) {
    return fail("cd: OLDPWD not set");
  }
  const segments = back
    ? cwdSegments(session.oldCwd as string)
    : resolvePath(session.cwd, target);
  const node = lookup(root, segments);
  if (!node) {
    return fail(`cd: no such file or directory: ${target}`);
  }
  if (node.type === "file") {
    return fail(`cd: not a directory: ${target}`);
  }
  const next = segmentsToCwd(canonicalSegments(root, segments));
  changeDir(session, next);
  return done(back ? [plain(absolutePath(next))] : []);
}

function pwd({ session }: CommandContext): CommandResult {
  return done([plain(absolutePath(session.cwd))]);
}

function ls({
  args,
  session,
  root,
  env,
  piped,
}: CommandContext): CommandResult {
  const { flags, rest } = splitFlags(args);
  const targets = rest.length > 0 ? rest : ["."];
  const long = flags.has("l");
  const columns = flags.has("1") || piped ? 0 : env.columns;
  const files: FsNode[] = [];
  const folders: { path: string; node: FsNode }[] = [];
  const err: string[] = [];
  for (const path of targets) {
    const node = lookup(root, resolvePath(session.cwd, path));
    if (!node) {
      err.push(`ls: cannot access '${path}': No such file or directory`);
    } else if (node.type === "file") {
      files.push(node);
    } else {
      folders.push({ path, node });
    }
  }
  const out: Line[] = [];
  if (files.length > 0) {
    out.push(...listEntries(files, long, columns));
    if (folders.length > 0) {
      out.push(blank());
    }
  }
  for (const { path, node } of folders) {
    if (targets.length > 1) {
      out.push([seg(`${path}:`, "dim")]);
    }
    out.push(...listNode(node, long, columns));
    if (targets.length > 1) {
      out.push(blank());
    }
  }
  return finish(out, err, 2);
}

function tree({ args, session, root }: CommandContext): CommandResult {
  const target = splitFlags(args).rest[0];
  const node = lookup(root, resolvePath(session.cwd, target ?? "."));
  if (!node) {
    return fail(`tree: ${target}: No such file or directory`);
  }
  return done(treeLines(node, target ?? session.cwd));
}

function open(command: "cat" | "open", c: CommandContext): CommandResult {
  const out: Line[] = [];
  const err: string[] = [];
  let action: TerminalAction | undefined;
  for (const name of c.args) {
    const found = findNode(c.root, c.session.cwd, name);
    if (!found) {
      err.push(`${command}: ${name}: No such file or directory`);
      continue;
    }
    const { node } = found;
    if (node.type === "dir") {
      err.push(`${command}: ${name}: Is a directory, try ls ${name}`);
    } else if (command === "cat" && node.content !== undefined) {
      out.push(...splitText(node.content).map(plain));
    } else if (command === "cat" && node.kind === "post") {
      err.push(`cat: ${name}: could not load the post text, try again`);
    } else if (node.target) {
      out.push([seg(`Opening ${node.title}...`, "ok")]);
      action = node.target;
    } else {
      err.push(`open: ${name}: nothing to open it with, try cat ${name}`);
    }
  }
  return finish(out, err, 1, action);
}

function cat(c: CommandContext): CommandResult {
  if (c.args.length === 0) {
    return c.stdin ? done(c.stdin.map(plain)) : usage("Usage: cat <name>");
  }
  return open("cat", c);
}

function openCommand(c: CommandContext): CommandResult {
  return c.args.length === 0 ? usage("Usage: open <name>") : open("open", c);
}

function mkdir({ args, session, root }: CommandContext): CommandResult {
  const { flags, rest } = splitFlags(args);
  if (rest.length === 0) {
    return fail("mkdir: missing operand");
  }
  const err: string[] = [];
  for (const name of rest) {
    const error = makeDir(root, resolvePath(session.cwd, name), flags.has("p"));
    if (error) {
      err.push(
        `mkdir: cannot create directory '${name}': ${vfsMessage(error)}`
      );
    }
  }
  return finish([], err);
}

function touchCommand({ args, session, root }: CommandContext): CommandResult {
  if (args.length === 0) {
    return fail("touch: missing file operand");
  }
  const err: string[] = [];
  for (const name of args) {
    const error = touch(root, resolvePath(session.cwd, name));
    if (error) {
      err.push(`touch: cannot touch '${name}': ${vfsMessage(error)}`);
    }
  }
  return finish([], err);
}

const DOT = /(^|\/)\.\.?$/;

/**
Changes inside ~/notes for real. Everything else goes to the old joke
handler, which keeps its refusals and the rm -rf show exactly as they were.
*/
function rmCommand(c: CommandContext): CommandResult {
  const { args, session, root, env, sudo = false } = c;
  const legacy = (list: string[], pretend: boolean) =>
    rm(list, {
      cwd: session.cwd,
      root,
      sudo: pretend,
      reducedMotion: env.reducedMotion,
    });
  if (isWipeCommand(args, session.cwd)) {
    const result = legacy(args, sudo);
    return done(result.lines, result.action);
  }
  const flags = parseRmArgs(args);
  const real = flags.targets.filter(
    (target) =>
      !DOT.test(target) && isWritable(resolvePath(session.cwd, target))
  );
  const messages: string[] = [];
  for (const target of real) {
    const error = remove(
      root,
      resolvePath(session.cwd, target),
      flags.recursive
    );
    if (error && !(error === "missing" && flags.force)) {
      messages.push(`rm: cannot remove '${target}': ${vfsMessage(error)}`);
    }
  }
  const kept =
    real.length === 0 || flags.targets.length > real.length
      ? legacy(
          args.filter((arg) => !real.includes(arg)),
          false
        ).lines
      : [];
  const result = finish([], messages);
  return {
    ...result,
    out: sudo ? sudoLines() : [],
    err: [...result.err, ...kept],
    status: result.err.length + kept.length > 0 ? 1 : 0,
  };
}

function copyOrMove(command: "cp" | "mv", c: CommandContext): CommandResult {
  const { session, root } = c;
  const move = command === "mv";
  const { flags, rest } = splitFlags(c.args);
  if (rest.length === 0) {
    return fail(`${command}: missing file operand`);
  }
  if (rest.length === 1) {
    return fail(
      `${command}: missing destination file operand after '${rest[0]}'`
    );
  }
  const destArg = rest[rest.length - 1];
  const sources = rest.slice(0, -1);
  const destSegments = resolvePath(session.cwd, destArg);
  const destNode = lookup(root, destSegments);
  const intoDir = destNode?.type === "dir";
  if (sources.length > 1 && !intoDir) {
    return fail(`${command}: target '${destArg}' is not a directory`);
  }
  const base = intoDir ? canonicalSegments(root, destSegments) : destSegments;
  const err: string[] = [];
  for (const source of sources) {
    const found = move
      ? lookup(root, resolvePath(session.cwd, source))
      : findNode(root, session.cwd, source)?.node;
    if (!found) {
      err.push(
        `${command}: cannot stat '${source}': No such file or directory`
      );
      continue;
    }
    if (found.type === "dir" && !move && !flags.has("r") && !flags.has("R")) {
      err.push(`cp: -r not specified; omitting directory '${source}'`);
      continue;
    }
    const target = intoDir ? [...base, found.name] : base;
    const from = resolvePath(session.cwd, source);
    const error = move
      ? moveNode(root, canonicalSegments(root, from), target)
      : copyTree(
          root,
          found,
          found.type === "dir" ? canonicalSegments(root, from) : from,
          target,
          fileText
        );
    if (error) {
      err.push(transferMessage(command, error, source, destArg));
    }
  }
  return finish([], err);
}

function transferMessage(
  command: "cp" | "mv",
  error: VfsError,
  source: string,
  dest: string
): string {
  if (error === "unreadable") {
    return `${command}: cannot read '${source}': could not load the post text, try again`;
  }
  if (error === "into-self") {
    return command === "cp"
      ? `cp: cannot copy a directory, '${source}', into itself, '${dest}'`
      : `mv: cannot move '${source}' to a subdirectory of itself, '${dest}'`;
  }
  return command === "cp"
    ? `cp: cannot create regular file '${dest}': ${vfsMessage(error)}`
    : `mv: cannot move '${source}' to '${dest}': ${vfsMessage(error)}`;
}

function find({ args, session, root }: CommandContext): CommandResult {
  const firstPredicate = args.findIndex((arg) => arg.startsWith("-"));
  const paths = firstPredicate === -1 ? args : args.slice(0, firstPredicate);
  const predicates = firstPredicate === -1 ? [] : args.slice(firstPredicate);
  let name: string | undefined;
  let type: string | undefined;
  for (let i = 0; i < predicates.length; i += 2) {
    const predicate = predicates[i];
    const value = predicates[i + 1];
    if (predicate !== "-name" && predicate !== "-type") {
      return fail(`find: unknown predicate '${predicate}'`);
    }
    if (value === undefined) {
      return fail(`find: missing argument to '${predicate}'`);
    }
    if (predicate === "-name") {
      name = value;
    } else {
      type = value;
    }
  }
  const out: Line[] = [];
  const err: string[] = [];
  for (const path of paths.length > 0 ? paths : ["."]) {
    const node = lookup(root, resolvePath(session.cwd, path));
    if (!node) {
      err.push(`find: '${path}': No such file or directory`);
      continue;
    }
    const walk = (current: FsNode, shown: string) => {
      const last = shown.replace(/\/+$/, "").split("/").pop() as string;
      const kind = current.type === "dir" ? "d" : "f";
      if ((!name || globMatch(name, last)) && (!type || type === kind)) {
        out.push([seg(shown, nodeStyle(current))]);
      }
      if (current.type === "dir") {
        for (const child of current.children) {
          walk(child, `${shown.replace(/\/$/, "")}/${child.name}`);
        }
      }
    };
    walk(node, path);
  }
  return finish(out, err);
}

export const fileCommands: Record<string, Handler> = {
  cd,
  pwd,
  ls,
  tree,
  cat,
  open: openCommand,
  mkdir,
  touch: touchCommand,
  rm: rmCommand,
  cp: (c) => copyOrMove("cp", c),
  mv: (c) => copyOrMove("mv", c),
  find,
};
