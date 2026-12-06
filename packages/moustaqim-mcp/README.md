# Moustaqim MCP server

**Islamic prayer times, qibla direction and Hijri date for AI assistants** (Claude, Cursor, VS Code, Windsurf…).
14,788 cities, computed locally: no API key, no network call.

By [Moustaqim](https://moustaqim.com/), the same engine as the [prayer times on moustaqim.com](https://moustaqim.com/heure-priere/).

## Tools

| Tool | What it does |
|---|---|
| `get_prayer_times` | Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha for a city or coordinates, any date, 7 calculation methods |
| `get_next_prayer` | Next prayer and minutes left |
| `get_qibla` | Qibla bearing from true north |
| `get_hijri_date` | Gregorian to Hijri date (en / fr / ar month names) |
| `search_cities` | Search the 14,788 cities (coordinates, timezone, timetable page) |

Ask things like *"What time is Maghrib in Lyon today?"*, *"Qibla direction from Montreal?"*, *"When does Ramadan 2027 start in the Hijri calendar?"*

## Install

**Claude Desktop / Claude Code / Cursor / any MCP client** (`mcpServers` config):

```json
{
  "mcpServers": {
    "moustaqim": {
      "command": "npx",
      "args": ["-y", "moustaqim-mcp"]
    }
  }
}
```

Claude Code: `claude mcp add moustaqim -- npx -y moustaqim-mcp`

## Calculation methods

`UOIF` (France), `ISNA` (North America, default), `MWL` (Europe), `MAKKAH` (Umm al-Qura), `EGYPT`, `KARACHI` (South Asia), `TEHRAN`. Asr: `standard` or `hanafi`.

## Links

- Full timetables, Ramadan calendar, 32 languages: [moustaqim.com/heure-priere](https://moustaqim.com/heure-priere/)
- JavaScript library: [`moustaqim` on npm](https://www.npmjs.com/package/moustaqim)

License MIT. By [Moustaqim](https://moustaqim.com/).
