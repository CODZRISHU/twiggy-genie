# Connecting External MCP Clients

Twiggy Genie exposes a remote **Streamable HTTP** MCP server at:

- Local: `http://localhost:3002/mcp`
- Production: `https://<your-mcp-service>/mcp`

## 1. Obtain a Bearer JWT
```bash
curl -X POST http://localhost:3001/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Pune","budget":500}'
```

Response:
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

## 2. MCP Inspector
```bash
npx @modelcontextprotocol/inspector
```
- Transport: **Streamable HTTP**
- URL: `http://localhost:3002/mcp`
- Header: `Authorization: Bearer <TOKEN>`

## 3. Claude Desktop
Add to `claude_desktop_config.json` (using `mcp-remote` if your client uses stdio bridge):
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "http://localhost:3002/mcp",
        "--header",
        "Authorization: Bearer <TOKEN>"
      ]
    }
  }
}
```

## 4. Cursor / Streamable HTTP Clients
Add to `.cursor/mcp.json`:
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "http://localhost:3002/mcp",
      "headers": {
        "Authorization": "Bearer <TOKEN>"
      }
    }
  }
}
```
