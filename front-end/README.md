# ByteChef Embedded Sample App Frontend

This is a Next.js application that uses integrations and embeds the ByteChef workflow builder

## Prerequisites

- Node.js 14.x or higher
- npm or yarn

## Installation

1. Clone the repository
2. Navigate to the frontend directory:

   ```bash
   cd front-end
   ```

3. Install dependencies:

   ```bash
   npm install
   ```

4. Configure environment variables (see [Configuration](#configuration)).

## Configuration

Create a `.env.local` file in `front-end/` (it is gitignored). Every variable is optional; set only the ones whose default
does not fit. The `NEXT_PUBLIC_*` variables are read in `src/lib/config.ts`, `BYTECHEF_PLATFORM_API_KEY` in
`src/lib/server-config.ts`; `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` are read in `src/lib/chat-model.ts`.

| Variable | Default | Description |
|---|---|---|
| `NEXT_PUBLIC_BYTECHEF_APP_BASE_URL` | `http://localhost:8080` | Your ByteChef instance. Use `https://app.bytechef.io` for **ByteChef Cloud**; for a **self-hosted** instance use its URL (`http://localhost:8080` for a default local install). |
| `NEXT_PUBLIC_BACKEND_APP_BASE_URL` | `http://localhost:3001` | This sample's back-end, which signs the connected-user JWT (`POST /api/token`). |
| `NEXT_PUBLIC_BYTECHEF_ENVIRONMENT` | `DEVELOPMENT` | ByteChef environment every call targets: `DEVELOPMENT`, `STAGING` or `PRODUCTION`. Sent as the `X-ENVIRONMENT` header; integrations, connections and workflows are separate per environment. |
| `NEXT_PUBLIC_BYTECHEF_EXTERNAL_USER_ID` | `1234567890` | Your app's id for the demo user. It becomes the JWT `sub` claim, so ByteChef scopes this user's connections and workflows to it. Change it to simulate a different end user. |
| `NEXT_PUBLIC_BYTECHEF_MCP_SERVER_URL` | *(empty)* | URL of a ByteChef MCP Server. Only needed for the **MCP Chat** page. |
| `ANTHROPIC_API_KEY` | *(none)* | Anthropic API key for the **MCP Chat** and **ComponentKit Chat** pages, and for the **Runs in this app** mode of the **Build with Your Own Agent** page. |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Claude model those chat pages use. |
| `BYTECHEF_PLATFORM_API_KEY` | *(none)* | Embedded API key of a ByteChef administrator, used server-side only by the **Code** tabs of the **Automation Playground** and **Integration Playground** to deploy code workflows. See [Code playgrounds](#code-playgrounds). Never prefix it with `NEXT_PUBLIC_`. |
| `BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET` | *(none)* | The `whsec_...` signing secret from **Settings > Trigger Events** in ByteChef, used server-side only by the **Triggers** tab of the **ComponentKit Playground** to verify trigger events. See [ComponentKit Playground: Triggers](#componentkit-playground-triggers). Never prefix it with `NEXT_PUBLIC_`. |
| `WORKFLOW_BUILDER_AGENT_SIGNING_SECRET` | *(none)* | The signing secret of the demo user's `sampleApp` connection, used server-side only by the **Build with Your Own Agent** page to verify the results and agent replies ByteChef posts back. Set the same value on the connection. Never prefix it with `NEXT_PUBLIC_`. |
| `WORKFLOW_BUILDER_AGENT_WORKFLOW_UUID` | *(none)* | UUID of the agent workflow imported into ByteChef, which also names the demo user's provisioned reference to it, used server-side only by the **Runs in ByteChef** mode of the **Build with Your Own Agent** page to start the agent. See [Build with Your Own Agent](#build-with-your-own-agent). |

Example for ByteChef Cloud:

```bash
NEXT_PUBLIC_BYTECHEF_APP_BASE_URL=https://app.bytechef.io
NEXT_PUBLIC_BYTECHEF_ENVIRONMENT=DEVELOPMENT
```

Restart `npm run dev` after changing `.env.local`: `NEXT_PUBLIC_*` values are inlined when Next.js compiles the app.

### ComponentKit Playground: Triggers

The **Triggers** tab of the **ComponentKit Playground** (`/component-kit?tab=triggers`; `/trigger-api` redirects there) subscribes the demo user to a component trigger through the
embedded Trigger API, manages the user's subscriptions, and shows the events ByteChef delivers as they arrive. Its
receiver, `POST /api/trigger-events`, verifies every delivery the way your backend should: the HMAC-SHA256 signature
over the raw body, a 5 minute timestamp tolerance, and deduplication by `X-ByteChef-Delivery`. The verification lives in
`src/lib/trigger-api/signature.ts`, written to be copied into your own backend. Events are kept in memory (the last
100) and are lost when `npm run dev` restarts.

1. Connect an integration for the demo user (for example on the **Integrations** page) whose component has triggers.
2. ByteChef must be able to reach the receiver. It refuses webhook URLs whose host resolves to a loopback or private
   address. Pick one:
   - **Tunnel (works with ByteChef Cloud):** run `cloudflared tunnel --url http://localhost:3000` (or
     `ngrok http 3000`) and use `<tunnel URL>/api/trigger-events`.
   - **Local ByteChef:** add the host of the URL you will save to `bytechef.webhook-delivery.allowed-hosts`
     (for example `BYTECHEF_WEBHOOKDELIVERY_ALLOWEDHOSTS=localhost,127.0.0.1`). The match is exact against the host as
     written in the URL, so `localhost` does not cover `127.0.0.1` and the other way round. When ByteChef runs in
     Docker, `localhost` and `127.0.0.1` are the container itself: use `http://host.docker.internal:3000/api/trigger-events`
     and allow-list `host.docker.internal`.
   A tunnel publishes the app on the internet. `src/proxy.ts` therefore answers `404` to every request that does not
   come from this machine (`localhost`, `127.0.0.1` or `::1`, with no `X-Forwarded-Host` pointing elsewhere), except
   `POST /api/trigger-events` and the two signed receivers of the [Build with Your Own Agent](#build-with-your-own-agent).
   The pages, the live event stream and the routes that act as the demo user or with
   `BYTECHEF_PLATFORM_API_KEY` stay reachable only locally. Still stop the tunnel when the demo is over.
3. In ByteChef, open **Settings > Trigger Events** for the environment in `NEXT_PUBLIC_BYTECHEF_ENVIRONMENT`, save the
   receiver URL as the webhook URL, and copy the signing secret into `BYTECHEF_TRIGGER_EVENTS_SIGNING_SECRET` in
   `.env.local`. Restart `npm run dev`.
4. Press **Send test event** in Settings. The tab's **Webhook reachable** item turns green and the test event appears
   under **Live events**.
5. Pick the component and trigger, fill in the input and subscribe. ByteChef's trigger `inputSchema` carries the type,
   description and required flag of each input, but not its option list, so enter option values as the ids the app
   uses (for example a Slack channel id such as `C0123456789`), and use the **JSON** toggle for lists of objects. Make the trigger fire in the connected app and
   watch the `trigger.event` arrive.

The tab calls ByteChef with the demo user's JWT, so it cannot set a per-subscription `webhookUrl` (only API-key
callers can): every event goes to the environment webhook URL. A delivery that fails the signature check is shown in
red with the reason and answered `401`, which ByteChef does not retry. Without a configured secret the receiver answers
`503`, which ByteChef retries up to three times before dropping the event.

### Integration Playground

The **Integration Playground** page (`/integration`) has two tabs. **Built in ByteChef** works with an integration built
in ByteChef's editor: it lists the step to prepare a Gmail integration in **Embedded › Integrations** (with a sample
workflow that answers a request with the connected user's latest emails), lets you pick an integration from
`GET /api/embedded/v1/integrations`, link to the Integrations page to connect it, then enable one of its workflows on
the connected user's instance and run it through its request trigger. **Code** (`/integration?tab=code`) is the code
playground described below. The **Automation Playground** (`/automation`) has the same two tabs for catalog
workflows. The old `/integration-code-playground` and `/automation-code-playground` URLs redirect to the **Code** tabs.

### Code playgrounds

The **Code** tabs of the **Automation Playground** and **Integration Playground** deploy a JavaScript code workflow you
edit in the page, then let you run it - a catalog code project is provisioned as a reference for the demo user, a code
integration is connected and has its workflow enabled on the demo user's integration instance. Both starters include a
workflow started by the Gmail **New Email** trigger, one that calls the Gmail **Search Email** action, and one that posts
each new email to the Slack channel in its `channel` input through a declared `slack` connection, so connect a Gmail
account first. For the Slack workflow the catalog project binds one of the demo user's Slack connections, while the
integration uses the Slack connection an administrator picks when enabling that workflow in the integration's instance
configuration. A deploy therefore leaves the integration's Slack workflow disabled until an administrator picks that
connection and sets its `channel` input. On the Automation Playground's Code tab, put the input (and, optionally, which of
the demo user's connections to use) in the provision body, for example
`{"connections": {"slack": 57}, "inputs": {"channel": "C0123456"}}`: the page sends it with
`POST /api/embedded/v1/automation/workflow-templates/{workflowUuid}/provision`, and for a reference that already exists
stores the inputs with `PUT /api/embedded/v1/automation/workflows/{workflowUuid}/inputs`. Deploying is an administrator
operation, so these pages call
`POST /api/embedded/v1/automation-project-code-workflows/deploy` and
`POST /api/embedded/v1/integration-code-workflows/deploy?enable=true` from Next.js route handlers
(`src/app/api/code-playground/`) with a platform API key instead of the connected-user JWT. The key stays on the
server; without it both Code tabs show these setup steps instead of the editor, and the Built in ByteChef
tabs still work.

1. Sign in to ByteChef as an administrator and switch to the environment set in `NEXT_PUBLIC_BYTECHEF_ENVIRONMENT`
   (an API key belongs to the environment it was created in).
2. Open **Embedded › Settings › API Keys** (`/embedded/settings/api-keys`) and create a key. It is an Embedded API key
   owned by your user, so it carries your administrator role. An organization key from **Settings › Organization ›
   Admin API Keys** does not work: the deploy endpoints reject it with `401`.
3. Add it to `.env.local` and restart the front-end:

   ```bash
   BYTECHEF_PLATFORM_API_KEY=<your API key>
   ```

A code integration is keyed by its component, so deploying the Integration Playground Code tab's starter (built on
`googleMail`) and the standalone `bytechef-embedded-integration-sample-code-workflow-javascript` sample update the same
code integration. A visual Gmail integration you already have is left alone: the deploy creates or updates a separate
code integration next to it, and the playground picks the one whose description matches the source.

`enable=true` enables the integration in this environment through its instance configuration, which holds the OAuth app
credentials. When the code integration has no configuration yet, ByteChef creates one, and refuses to enable it when the
component needs OAuth app credentials (Gmail does). The refused deploy is rolled back, so prepare the code integration in
ByteChef once before the first deploy:

1. **Embedded › Integrations › New Code Integration**: pick JavaScript and the **Gmail** component, and give it a name
   that tells it apart from a visual Gmail integration, for example `Gmail Code`.
2. **Embedded › Integration Configurations › New**: pick that code integration, choose its OAuth2 authorization, enter
   the client id and secret of your Google OAuth app (the same ones a visual Gmail configuration uses), and enable it.
3. Deploy from the playground. It finds the code integration by its component, publishes your source as its new version
   and moves the configuration to it, keeping the credentials.

Only one code integration per component can exist for the playground to deploy to: with two, the deploy cannot tell which
one to update and fails.

**Release templates to the environment.** Publishing or deploying a project exposes nothing to connected users on its
own: embedded automation projects are released to an environment through a configuration (a pinned published version,
an enabled switch, per-workflow switches and Show in Automation Hub). In ByteChef go to **Embedded › Automation
Workflows**, expand the project, open the **Configurations** tab and create a configuration for the environment the app
runs against (`BYTECHEF_ENVIRONMENT`), enabled and pinned to the published version. Without it the Automation Hub and
templates pages are empty. An administrator can turn a project or workflow off, which pauses connected users'
references (attention reason `TURNED_OFF_BY_ADMINISTRATOR`) until it is turned on again. The Automation Code
Playground does this automatically: its deploy route sends the `release` flag, which points the environment's
configuration at the new version (creating an enabled one if none exists, and never re-enabling a disabled one).

**Activate a template in place.** Each card on `/automations/templates` has an **Activate** button that opens the SDK's
`useActivationDialog`: connect the accounts the template needs (through the regular connect dialog, against the
integration that backs each component — so the integration must exist with an enabled configuration in this
environment), fill its inputs, and activate. "Edit workflow" copies the template and opens it on `/automations/{uuid}`.

### Field Mapping Playground

The **Field Mapping Playground** page (`/field-mapping`) shows how a connected user maps your application's fields to
their integration's fields in the Connect dialog, and what the Field Mapping component does with that mapping at run
time.

1. **Prepare the workflow.** The page builds a sample integration workflow for the object name you enter: a
   `field_mapping` input with that `objectName`, a Request trigger, and the Field Mapping **Map to Integration Object**
   and **Map to Application Object** actions applied to the request body. Paste it into the Workflow Code Editor of a
   Salesforce integration, publish it and enable it in the integration's configuration.
2. **Describe your fields.** Edit the object name and your application's fields (name, label, type). They become
   `mapObjectFields[objectName].applicationFields`. A dotted name such as `company.name` reaches into a nested object.
3. **Map in the Connect dialog.** Pick an integration and open the dialog. `objectTypes.get` returns a fixed list and
   `integrationFields.get` calls `executeAction`, which runs a component action on the user's own connection. The
   Salesforce entry runs `soqlQuery` against `FieldDefinition`. To support another CRM, add an entry keyed by its
   component name to `INTEGRATION_FIELD_SOURCES` in `src/app/field-mapping/integration-field-sources.ts`.
4. **Read the stored mapping.** After the dialog closes, the page reads the saved value back from
   `GET /api/embedded/v1/integrations/{id}`.
5. **Preview.** `src/app/field-mapping/apply-field-mapping.ts` applies a mapping to a sample record in the browser with
   the Field Mapping component's rules, to the integration and back. **Run on ByteChef** sends the same record to the
   sample workflow so you can compare.

ByteChef sends a field mapping input's type as `FIELD_MAPPING`, and `@bytechef/embedded` 0.4.0 and earlier only render
the mapping for `field_mapping`. With those versions the dialog shows the workflow without its mapping section. Link an
SDK build with the fix (see [Developing with the Embedded React SDK](#developing-with-the-embedded-react-sdk)) to see the
mapping UI; the page lists what to check.

### AI Copilot in the builder and the Automation Hub

The embedded builder on `/automations/{uuid}` and inside the Automation Hub shows ByteChef's AI Copilot: a **Copilot**
item in the builder's right sidebar opens a chat that explains the workflow (**Ask**) or builds and changes it
(**Build**), confined to the demo user's own workflow. The Automation Hub's **Create with AI** button creates a blank
automation from a description and opens it with the Copilot building it. Nothing in this app turns them on: they appear
when the ByteChef server has `bytechef.ai.copilot.enabled=true` and an AI provider enabled under **Settings > AI > AI
Providers**. Without that, the builder has no Copilot item and the Hub has no **Create with AI** button.

### Build with ByteChef Copilot

The **Build with ByteChef Copilot** page (`/automations/chat`) is a chat with ByteChef's Copilot that builds one workflow
for the demo user. It needs the same Copilot setup on the ByteChef server as above. Opening the page creates an empty
workflow for the chat to work on.

### Build with Your Own Agent

The **Build with Your Own Agent** page (`/workflow-builder-agent`) lets an agent build and manage the demo user's
workflows, either as a workflow in ByteChef (**Runs in ByteChef**) or in this app's server (**Runs in this app**). The
page's setup cards and `sample-app-component/README.md` list the steps; the agent workflow must be released to the
environment as described under **Release templates to the environment** in [Code playgrounds](#code-playgrounds).

- **Reaching the app.** Every workflow the agent builds ends with the `sampleApp` component, which posts its result to
  `/api/workflow-builder-agent/results`, and the in-ByteChef agent posts its reply to
  `/api/workflow-builder-agent/replies`. Set the connection's `baseUrl` to this app as ByteChef reaches it:
  `http://host.docker.internal:3000` when ByteChef runs in Docker, or a tunnel URL for ByteChef Cloud. `src/proxy.ts`
  lets these two signed `POST`s through from any host, like `POST /api/trigger-events`, and still answers `404` to every
  other remote request. Both receivers check the signature, the 5 minute tolerance and that the same signature has not
  been received before.
- **Confirmation.** Turning a workflow on and deleting it need the user's confirmation through a confirmation token. In
  **Runs in this app** mode the app enforces it: the agent may pass a token only if a tool returned it before the
  user's latest message. In **Runs in ByteChef** mode each message starts a new, stateless run, so the app cannot
  check it, and the rule is in the agent's prompt only.

- **Connecting accounts.** In **Runs in this app** mode the chat shows a **Connect accounts** card when the workflow the
  agent just built or changed uses an account the user has not connected. The card opens the Connect dialog of the
  matching integration. An app without an integration in ByteChef cannot be connected from the card. In **Runs in
  ByteChef** mode only the agent's text comes back, so there is no card.

## Running the Frontend

1. For development (with hot reloading):

   ```bash
   npm run dev
   ```

2. For production:

   ```bash
   npm run build
   npm start
   ```

The frontend application will start on http://localhost:3000.

## How It Works

1. The backend generates JWT tokens that authenticate requests to the ByteChef API
2. The frontend fetches a token from the backend and uses it to authenticate with ByteChef
3. The frontend embeds the ByteChef workflow builder using the authenticated connection

## API Endpoints

### Backend

- `GET /health`: Health check endpoint
- `POST /api/token`: Generate a JWT token
  - Request body: `{ "externalUserId": "user123", "name": "User Name" }`
  - Response: `{ "token": "jwt-token-here" }`

## Developing with the Embedded React SDK

The sample app depends on `@bytechef/embedded` via a local `file:` reference. When you modify the SDK source code, changes do **not** propagate automatically — you must rebuild the SDK and reinstall it in the sample app.

### After making changes to the SDK

```bash
# 1. Build the SDK
cd <repo-root>/sdks/frontend/embedded/library
npm run build

# 2. Reinstall the SDK in the sample app (copies the new build)
cd <repo-root>/../bytechef-samples/bytechef-embedded-sample-app/front-end
npm install --install-links

# 3. Clear the Next.js cache and restart
rm -rf .next
npm run dev
```

The `--install-links` flag ensures npm **copies** the package files instead of creating a symlink (symlinks cause module resolution issues with Next.js Turbopack).

### Continuous development workflow

For iterative SDK development, run the SDK build in watch mode in a separate terminal:

```bash
# Terminal 1 — SDK auto-rebuild on changes
cd <repo-root>/sdks/frontend/embedded/library
npm run watch

# Terminal 2 — After each rebuild, reinstall in the sample app
cd <repo-root>/../bytechef-samples/bytechef-embedded-sample-app/front-end
npm install --install-links
```

Note: even with watch mode, you still need to re-run `npm install --install-links` in the sample app after each rebuild since `file:` dependencies are copied at install time.

## Troubleshooting

- If you encounter CORS issues, ensure that the backend is running and properly configured to allow requests from the frontend origin
- If authentication fails, check that your JWT token is being generated correctly with the proper private key and KID
- If you get `Module not found: Can't resolve '@bytechef/embedded'`, run `npm install --install-links` in the front-end directory — do not use plain `npm install` as it creates symlinks that Turbopack cannot resolve
- For any other issues, check the console logs in both the backend and frontend applications
