# Lowpoint Cash Cycle

Profitable but always short of cash? Your money may be stuck in unpaid invoices and stock. Write your yearly revenue, cost of sales and what customers owe you, the stock you hold and what you owe suppliers (or the days instead) in a `cashcycle` code block, and the plugin shows your cash conversion cycle in days, how much cash it ties up, what one day of faster collection frees, and how much extra cash growth will need. Compare collecting faster, paying suppliers later or holding less stock.

![Lowpoint Cash Cycle](images/screenshot.png)

## Quick start

Run the command **Lowpoint Cash Cycle: Insert a cash cycle calculator**, or write:

````
```cashcycle
currency: USD
revenue: 600000
cost of sales: 360000
receivables: 75000
inventory: 50000
payables: 30000
growth: 20%
scenario | Collect 10 days faster | customer days -10
scenario | Pay suppliers at 45 days | supplier days 45
scenario | Leaner stock | stock days -20%
```
````

## Block format

| Line | Meaning |
| --- | --- |
| `revenue: 600000` | Sales per year (required) |
| `cost of sales: 360000` | Cost of goods sold per year. Leave it out for a service business (revenue is used) |
| `receivables: 75000` or `customer days: 45` | What customers owe you today, or how many days they take to pay |
| `inventory: 50000` or `stock days: 50` | Stock on hand today, or how many days stock sits before it sells |
| `payables: 30000` or `supplier days: 30` | What you owe suppliers today, or how many days you take to pay them |
| `growth: 20%` | Optional: sales growth, to see the extra cash it ties up |
| `scenario \| name \| changes` | Comma separated: `customer days -10` adds, `supplier days 45` sets, `stock days -20%` scales; also `revenue +20%`, `growth 30%` |

Short names work too: `dso`, `dio`, `dpo`, `cogs`, `debtors`, `stock`, `creditors`. Lines starting with `#` and text after ` #` are comments.

## How it calculates

Customer days = receivables / revenue x 365. Stock days = inventory / cost of sales x 365. Supplier days = payables / cost of sales x 365. Cycle days = customer days + stock days - supplier days. Cash tied up = revenue / 365 x customer days + cost of sales / 365 x (stock days - supplier days). Extra cash for growth = cash tied up x growth.
## Lowpoint Pro (optional, paid)

The calculator is free and complete. [Lowpoint Pro](https://machinebout.gumroad.com/l/lowpoint-pro-obsidian) (US$12, one time) adds two buttons under each block: **Copy as Markdown** (summary and case table, ready to paste into a cash review or a bank update) and **Export CSV** (saves the case table next to your note for Excel or Google Sheets). The same key works in every Lowpoint plugin (Cash Flow, Runway, Break Even, MRR, Rate, Hire, Price, Sales Goal) and includes 9 ready money notes. Without a key the buttons only explain Pro.

To turn Pro on, paste your key in Settings > Lowpoint Cash Cycle and press Verify.

## Privacy and network use

Everything is calculated in your vault. The plugin collects nothing, has no telemetry and needs no account. It makes exactly one kind of network request: when YOU press Verify for a Lowpoint Pro license key, the key and the product id are sent to Gumroad's license API (`https://api.gumroad.com/v2/licenses/verify`) to confirm the purchase. Nothing else is ever sent.

## Related

Other free Lowpoint plugins: [Lowpoint Sales Goal](https://community.obsidian.md/plugins/lowpoint-sales-goal) (leads and deals for a revenue goal), [Lowpoint Price](https://community.obsidian.md/plugins/lowpoint-price) (price increase or discount), [Lowpoint Cash Flow](https://community.obsidian.md/plugins/lowpoint-cash-flow) (13 week cash forecast), [Lowpoint Runway](https://community.obsidian.md/plugins/lowpoint-runway) (runway and burn rate), [Lowpoint Break Even](https://community.obsidian.md/plugins/lowpoint-break-even) (break even point), [Lowpoint MRR](https://community.obsidian.md/plugins/lowpoint-mrr) (subscription revenue), [Lowpoint Rate](https://community.obsidian.md/plugins/lowpoint-rate) (freelance rate), [Lowpoint Hire](https://community.obsidian.md/plugins/lowpoint-hire) (cost of a new hire).

## License

MIT

## Support

This plugin is free and stays free. If it saves you time, you can leave a tip of any amount here: https://machinebout.gumroad.com/l/support-obsidian-plugins . A tip unlocks nothing; it helps pay for fixes and new features.
