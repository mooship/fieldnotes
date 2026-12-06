import {
  type CommandContext,
  type CommandResult,
  done,
  fail,
  finish,
  type Handler,
  readLines,
  splitFlags,
  usage,
} from "./terminal-cmd";
import { type FsNode, findNode } from "./terminal-fs";
import { type Line, plain, seg } from "./terminal-output";
import {
  compileGrep,
  cutLine,
  grepLines,
  headLines,
  parseFieldList,
  sortLines,
  tailLines,
  translate,
  uniqLines,
  wordCounts,
} from "./terminal-text";

interface Source {
  name?: string;
  lines: string[];
}

/** The files named, or the piped text when none are. Nothing at all means the caller should print usage. */
function gather(
  c: CommandContext,
  command: string,
  files: string[]
): { sources: Source[]; err: string[] } | undefined {
  if (files.length === 0) {
    return c.stdin ? { sources: [{ lines: c.stdin }], err: [] } : undefined;
  }
  const sources: Source[] = [];
  const err: string[] = [];
  for (const name of files) {
    const read = readLines(
      command,
      name,
      findNode(c.root, c.session.cwd, name)?.node
    );
    if ("error" in read) {
      err.push(read.error);
    } else {
      sources.push({ name, lines: read.lines });
    }
  }
  return { sources, err };
}

interface CountedArgs {
  count: number;
  files: string[];
}

function countArgs(
  command: string,
  args: string[]
): CountedArgs | { error: string } {
  let count = 10;
  const files: string[] = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "-n") {
      i += 1;
      const value = args[i] ?? "";
      if (!/^\d+$/.test(value)) {
        return { error: `${command}: invalid number of lines: '${value}'` };
      }
      count = Number(value);
    } else {
      const attached = /^-n(\d+)$|^-(\d+)$/.exec(arg);
      if (attached) {
        count = Number(attached[1] ?? attached[2]);
      } else {
        files.push(arg);
      }
    }
  }
  return { count, files };
}

function headOrTail(command: "head" | "tail"): Handler {
  return (c) => {
    const parsed = countArgs(command, c.args);
    if ("error" in parsed) {
      return fail(parsed.error);
    }
    const input = gather(c, command, parsed.files);
    if (!input) {
      return usage(`Usage: ${command} [-n N] <file>`);
    }
    const pick = command === "head" ? headLines : tailLines;
    const out: Line[] = [];
    input.sources.forEach((source, index) => {
      if (parsed.files.length > 1) {
        out.push(...(index > 0 ? [[]] : []), [
          seg(`==> ${source.name} <==`, "dim"),
        ]);
      }
      out.push(...pick(source.lines, parsed.count).map(plain));
    });
    return finish(out, input.err);
  };
}

function wc(c: CommandContext): CommandResult {
  const { flags, rest } = splitFlags(c.args);
  const input = gather(c, "wc", rest);
  if (!input) {
    return usage("Usage: wc [-l] [-w] [-c] <file>");
  }
  const all = !flags.has("l") && !flags.has("w") && !flags.has("c");
  const rows = input.sources.map((source) => {
    const counts = wordCounts(source.lines);
    return {
      name: source.name,
      numbers: [
        ...(all || flags.has("l") ? [counts.lines] : []),
        ...(all || flags.has("w") ? [counts.words] : []),
        ...(all || flags.has("c") ? [counts.bytes] : []),
      ],
    };
  });
  if (rows.length > 1) {
    rows.push({
      name: "total",
      numbers: rows[0].numbers.map((_, column) =>
        rows.reduce((sum, row) => sum + row.numbers[column], 0)
      ),
    });
  }
  const width = Math.max(
    1,
    ...rows.flatMap((row) => row.numbers.map((n) => String(n).length))
  );
  const out = rows.map((row) =>
    plain(
      [
        ...row.numbers.map((n) => String(n).padStart(width)),
        ...(row.name ? [row.name] : []),
      ].join(" ")
    )
  );
  return finish(out, input.err);
}

function sort(c: CommandContext): CommandResult {
  const { flags, rest } = splitFlags(c.args);
  const input = gather(c, "sort", rest);
  if (!input) {
    return usage("Usage: sort [-r] [-n] [-u] <file>");
  }
  const lines = sortLines(
    input.sources.flatMap((source) => source.lines),
    {
      reverse: flags.has("r"),
      numeric: flags.has("n"),
      unique: flags.has("u"),
    }
  );
  return finish(lines.map(plain), input.err);
}

function uniq(c: CommandContext): CommandResult {
  const { flags, rest } = splitFlags(c.args);
  const input = gather(c, "uniq", rest);
  if (!input) {
    return usage("Usage: uniq [-c] <file>");
  }
  const lines = uniqLines(
    input.sources.flatMap((source) => source.lines),
    flags.has("c")
  );
  return finish(lines.map(plain), input.err);
}

function cut(c: CommandContext): CommandResult {
  let delimiter = "\t";
  let list: string | undefined;
  const files: string[] = [];
  for (let i = 0; i < c.args.length; i += 1) {
    const arg = c.args[i];
    if (arg === "-d" || arg === "-f") {
      const value = c.args[i + 1] ?? "";
      i += 1;
      if (arg === "-d") {
        delimiter = value;
      } else {
        list = value;
      }
    } else if (arg.startsWith("-d")) {
      delimiter = arg.slice(2);
    } else if (arg.startsWith("-f")) {
      list = arg.slice(2);
    } else {
      files.push(arg);
    }
  }
  if (list === undefined) {
    return fail("cut: you must specify a list of fields, as in -f 1,3", 2);
  }
  const ranges = parseFieldList(list);
  if (!ranges) {
    return fail(`cut: invalid field list: '${list}'`, 2);
  }
  if (delimiter.length !== 1) {
    return fail("cut: the delimiter must be a single character", 2);
  }
  const input = gather(c, "cut", files);
  if (!input) {
    return usage("Usage: cut -d <char> -f <list> <file>");
  }
  const lines = input.sources.flatMap((source) =>
    source.lines.map((line) => cutLine(line, delimiter, ranges))
  );
  return finish(lines.map(plain), input.err);
}

function tr(c: CommandContext): CommandResult {
  const { flags, rest } = splitFlags(c.args);
  const remove = flags.has("d");
  const [from, to] = rest;
  if (from === undefined || (!remove && to === undefined)) {
    return usage("Usage: tr [-d] <set1> [set2], with text piped in");
  }
  if (!c.stdin) {
    return fail("tr: there is nothing to read, pipe some text in", 2);
  }
  return done(
    c.stdin.map((line) => plain(translate(line, from, to ?? "", remove)))
  );
}

function highlight(text: string, ranges: [number, number][]): Line {
  const parts: Line = [];
  let at = 0;
  for (const [from, to] of ranges) {
    if (from > at) {
      parts.push(seg(text.slice(at, from)));
    }
    parts.push(seg(text.slice(from, to), "key"));
    at = to;
  }
  if (at < text.length || parts.length === 0) {
    parts.push(seg(text.slice(at)));
  }
  return parts;
}

interface GrepFile {
  name: string;
  lines: string[];
}

function grepFiles(
  c: CommandContext,
  files: string[],
  recursive: boolean
): { found: GrepFile[]; err: string[] } {
  const found: GrepFile[] = [];
  const err: string[] = [];
  const collect = (node: FsNode, shown: string) => {
    if (node.type === "dir") {
      for (const child of node.children) {
        collect(
          child,
          shown ? `${shown.replace(/\/$/, "")}/${child.name}` : child.name
        );
      }
      return;
    }
    const read = readLines("grep", shown, node);
    if ("error" in read) {
      err.push(read.error);
    } else {
      found.push({ name: shown, lines: read.lines });
    }
  };
  for (const name of files) {
    const hit = findNode(c.root, c.session.cwd, name);
    if (hit?.node.type === "dir" && recursive) {
      collect(hit.node, name === "." ? "" : name);
    } else {
      const read = readLines("grep", name, hit?.node);
      if ("error" in read) {
        err.push(read.error);
      } else {
        found.push({ name, lines: read.lines });
      }
    }
  }
  return { found, err };
}

function grep(c: CommandContext): CommandResult {
  const { flags, rest } = splitFlags(c.args);
  const [pattern, ...files] = rest;
  if (pattern === undefined) {
    return usage(
      "Usage: grep [-i] [-n] [-c] [-l] [-v] [-r] <pattern> [file...]"
    );
  }
  const regex = compileGrep(pattern, flags.has("i"));
  if (!regex) {
    return fail(`grep: invalid regular expression: ${pattern}`, 2);
  }
  const recursive = flags.has("r") || flags.has("R");
  const targets = files.length === 0 && recursive ? ["."] : files;
  let sources: GrepFile[];
  let err: string[] = [];
  if (targets.length === 0) {
    if (!c.stdin) {
      return usage(
        "Usage: grep [-i] [-n] [-c] [-l] [-v] [-r] <pattern> [file...]"
      );
    }
    sources = [{ name: "", lines: c.stdin }];
  } else {
    const gathered = grepFiles(c, targets, recursive);
    sources = gathered.found;
    err = gathered.err;
  }
  const showName = targets.length > 1 || recursive;
  const out: Line[] = [];
  let matched = false;
  for (const source of sources) {
    const hits = grepLines(source.lines, regex, flags.has("v"));
    matched ||= hits.length > 0;
    const label = showName ? [seg(source.name, "accent"), seg(":", "dim")] : [];
    if (flags.has("l")) {
      if (hits.length > 0) {
        out.push([seg(source.name || "(standard input)", "accent")]);
      }
    } else if (flags.has("c")) {
      out.push([...label, seg(String(hits.length))]);
    } else {
      for (const hit of hits) {
        out.push([
          ...label,
          ...(flags.has("n")
            ? [seg(String(hit.number), "ok"), seg(":", "dim")]
            : []),
          ...highlight(hit.text, hit.ranges),
        ]);
      }
    }
  }
  return {
    ...finish(out, err, 2),
    status: err.length > 0 ? 2 : matched ? 0 : 1,
  };
}

export const textCommands: Record<string, Handler> = {
  head: headOrTail("head"),
  tail: headOrTail("tail"),
  wc,
  sort,
  uniq,
  cut,
  tr,
  grep,
};
