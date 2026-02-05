#!/usr/bin/env node
const prompts = require("prompts");
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const skipPrompts = args.includes("--yes");

const defaults = {
  projectName: "my-app",
  db: "postgres",
  redis: true,
  framework: "express",
};

function updatePackageJson(projectPath, projectName) {
  const pkgPath = path.join(projectPath, "package.json");

  if (!fs.existsSync(pkgPath)) return;

  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));

  pkg.name = projectName;

  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
}

function copyDir(src, dest) {
  fs.mkdirSync(dest, { recursive: true });

  fs.readdirSync(src).forEach((file) => {
    const srcPath = path.join(src, file);
    const destPath = path.join(dest, file);

    if (fs.statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  });
}

(async () => {
  const config = skipPrompts
    ? defaults
    : await prompts([
        {
          type: "text",
          name: "projectName",
          message: "Project name:",
          initial: "my-app",
        },
        {
          type: "select",
          name: "db",
          message: "Choose database:",
          choices: [
            { title: "PostgreSQL", value: "postgres" },
            { title: "MySQL", value: "mysql" },
          ],
        },
        {
          type: "toggle",
          name: "redis",
          message: "Include Redis?",
          initial: true,
          active: "yes",
          inactive: "no",
        },
        {
          type: "select",
          name: "framework",
          message: "Choose framework:",
          choices: [
            { title: "Express", value: "express" },
            { title: "Fastify", value: "fastify" },
          ],
        },
      ]);

  const projectPath = path.join(process.cwd(), config.projectName);

  if (fs.existsSync(projectPath)) {
    console.log("❌ Folder already exists. Choose another name.");
    process.exit(1);
  }

  console.log(`\n📁 Creating project: ${config.projectName}\n`);

  // copy base templates
  const baseTemplate = path.join(__dirname, "../templates", config.db, "base");

  copyDir(baseTemplate, projectPath);

  // redis
  if (config.redis) {
    const redisCompose = path.join(
      __dirname,
      "../templates",
      config.db,
      "redis/docker-compose.redis.yml",
    );

    const composePath = path.join(projectPath, "docker-compose.dev.yml");

    fs.appendFileSync(composePath, "\n" + fs.readFileSync(redisCompose));
  }

  // framework app
  const appTemplate = path.join(
    __dirname,
    "../templates",
    config.db,
    "app",
    config.framework,
  );

  copyDir(appTemplate, projectPath);

  updatePackageJson(projectPath, config.projectName);

  console.log(`
🎉 Project ready!

Next steps:
cd ${config.projectName}
npm install
docker compose -f docker-compose.dev.yml up
`);
})();
