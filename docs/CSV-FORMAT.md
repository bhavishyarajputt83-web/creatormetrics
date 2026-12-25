# CSV Format / CSV प्रारूप

Ek row = ek video. Header row zaroori hai, column order koi bhi ho sakta hai.

| Column | Type | Example | Notes |
| --- | --- | --- | --- |
| `date` | ISO date/datetime | `2026-12-25T19:30:00Z` | Time dene se best-hour insight milta hai |
| `title` | text | `Shera ka Dost Part 1` | Comma ho to quotes me likhein: `"Shera, the Lion"` |
| `platform` | text | `Instagram` | Instagram / Facebook / YouTube / koi bhi |
| `views` | number | `150000` | Sirf number, comma ke bina behtar |
| `likes` | number | `9000` | |
| `comments` | number | `320` | |
| `shares` | number | `450` | |
| `saves` | number | `600` | |
| `follows` | number | `800` | Is video se aaye naye followers |

## Example

```csv
date,title,platform,views,likes,comments,shares,saves,follows
2026-12-20T19:30:00Z,Shera ka Dost Part 1,Instagram,150000,9000,320,450,600,800
2026-12-21T19:30:00Z,Tony ka Plan,Facebook,80000,4000,150,200,250,300
```

Galat date wali rows skip ho jaati hain aur error dikhta hai — baaki data load ho jaata hai.
