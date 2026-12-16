import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sources = [
  {
    "repo": "Leonxlnx/taste-skill",
    "rev": "952435f63acece7d2fcb4b4d3c1786c1c43603e0",
    "dir": "skills/taste-skill"
  },
  {
    "repo": "MengTo/Skills",
    "rev": "f83641b8d988b3fb63e20365fd3d47d9cb29dbb7",
    "dir": "agent-skills/web-design/html-demo"
  },
  {
    "repo": "Leonxlnx/cinetic",
    "rev": "95252313ff821e8c450455e13bdf013acb557369",
    "dir": "skills/cinetic"
  },
  {
    "repo": "Rieranthony/product-film-skill",
    "rev": "fe11efc429d5903e37274d0b294e1b95745b2881",
    "dir": "plugins/product-film/skills/product-film"
  },
  {
    "repo": "heygen-com/hyperframes-community-skills",
    "rev": "ba7a0bb6d3567d124c51f6074625043bfe0b32eb",
    "dir": "skills/session-story"
  },
  {
    "repo": "buildfastwithai/buildfast-skills",
    "rev": "761bde88bd0423ff56900f024bcbdfb4195dded7",
    "dir": "generative-film-skill"
  }
];
const root = fileURLToPath(new URL('../../../out/prompt-motion/upstream/', import.meta.url));
mkdirSync(root, { recursive: true });

for (const { repo, rev, dir } of sources) {
  const checkout = join(root, repo.split('/').at(-1));
  const git = (...args) => execFileSync('git', args, { cwd: checkout, encoding: 'utf8' });
  const entry = join(checkout, dir, 'SKILL.md');
  if (existsSync(entry) && existsSync(join(checkout, 'LICENSE')) && git('rev-parse', 'HEAD').trim() === rev) {
    console.log(entry);
    continue;
  }
  mkdirSync(checkout, { recursive: true });
  git('init', '--quiet');
  git('-c', 'core.hooksPath=/dev/null', 'fetch', '--depth=1', '--no-tags',
    `https://github.com/${repo}.git`, rev);
  git('sparse-checkout', 'set', '--no-cone', '/LICENSE*', '/NOTICE*', `/${dir}/`);
  git('-c', 'core.hooksPath=/dev/null', 'checkout', '--quiet', '--detach', rev);
  if (!existsSync(entry) || !existsSync(join(checkout, 'LICENSE'))) {
    throw new Error(`Missing skill or license in ${repo}`);
  }
  console.log(entry);
}
