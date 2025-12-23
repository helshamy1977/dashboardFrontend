# 🏆 Al-Raid CORTEX - Master KPI & Dashboard Guide

> **The Ultimate Sports Analytics Platform**
> 
> 84M+ Records | 8 Unified Dashboards | 500K Fans | 2-Year History

---

## 📊 Executive Summary

Al-Raid FC's CORTEX platform is a **unified fan analytics ecosystem** where every dashboard is connected via a single `fan_id`, enabling complete 360° customer journey analysis.

| Metric | Value |
|--------|-------|
| **Total Records** | 84M+ |
| **Unique Fans** | 500,000 |
| **Total Revenue (2yr)** | 9.3M SAR |
| **Daily Active Users** | 245,000 |
| **Loyalty Members** | 485,000 |

---

## 🎯 Dashboard 1: REVENUE ANALYTICS

### Hero KPIs (Big Numbers)
| KPI | Value | YoY Change | Query Hint |
|-----|-------|------------|------------|
| **Total Revenue (2yr)** | 9.3M SAR | +26% | `SUM(amount_sar)` |
| **2025 Revenue** | 5.2M SAR | +26% vs 2024 | Filter `purchase_year = 2025` |
| **Average Order Value** | 705 SAR | +8% | `AVG(amount_sar)` |
| **Unique Customers** | 8,500 | +15% | `COUNT(DISTINCT fan_id)` |
| **Payment Success Rate** | 98.2% | +0.4pp | `AVG(payment_successful)` |

### Revenue Breakdown Charts
| KPI | Visualization | Data |
|-----|--------------|------|
| **Revenue by Category** | Donut Chart | Merchandise 40%, Tickets 35%, OTT 20%, Sponsorship 5% |
| **Monthly Revenue Trend** | Area Chart | 24 months from `d1_fact_monthly_revenue_2yr` |
| **Daily Revenue Heatmap** | Calendar Heatmap | From `d1_fact_daily_revenue_2yr` |
| **Revenue by Region** | Geo Map | Cairo 35%, Alexandria 15%, Giza 15% |
| **Top Products** | Bar Chart | From `d1_dim_products` ranked by net_revenue |

### Advanced Revenue KPIs
| KPI | Value | Business Insight |
|-----|-------|-----------------|
| Repeat Purchase Rate | 42% | Customer loyalty indicator |
| Refund Rate | 1.8% | Quality/satisfaction metric |
| Revenue per Customer | 1,094 SAR | LTV indicator |
| Weekend vs Weekday Revenue | +45% weekend | Scheduling insight |
| Match Day Revenue Lift | +150-180% | Event-driven sales |

### AI Insight Prompts
- *"What product categories are underperforming vs last year?"*
- *"Which regions show highest growth potential?"*
- *"Predict next month's revenue based on historical patterns"*

---

## 🔥 Dashboard 2: FAN ENGAGEMENT HUB

### Hero KPIs
| KPI | Value | Benchmark | Query |
|-----|-------|-----------|-------|
| **Daily Active Users (DAU)** | 245,000 | 🎯 Target: 300K | `COUNT(DISTINCT fan_id) WHERE date = TODAY` |
| **Monthly Active Users (MAU)** | 1,850,000 | Industry: 1.5M | Last 30 days unique |
| **Avg Session Duration** | 14.2 min | Good: >10min | `AVG(session_duration)/60` |
| **Engagement Score** | 68/100 | Target: 75 | `AVG(engagement_score)` |
| **Mobile Usage** | 87% | Industry: 75% | Platform filter |

### Engagement Breakdown
| KPI | Visualization | Data |
|-----|--------------|------|
| **DAU/MAU Trend** | Dual Line Chart | Stickiness ratio (DAU/MAU = 13.2%) |
| **Platform Split** | Pie Chart | App 77%, Web 18%, Community 5% |
| **Hourly Engagement** | Heatmap | Peak 9-11pm (post-Isha prayer) |
| **Event Type Distribution** | Stacked Bar | app_open, post_view, comment, share |
| **Regional Engagement** | Choropleth Map | Cairo 38%, UAE 20%, KSA 18% |

### Behavioral KPIs
| KPI | Value | Significance |
|-----|-------|-------------|
| D7 Retention | 45% | Week 1 stickiness |
| D30 Retention | 15% | Month 1 retention |
| Prayer Time Dip | -28% Maghreb | Marketing blackout window |
| Evening Peak | +65% 9-11pm | Prime engagement window |
| Weekend Boost | +35% | Content scheduling insight |

### AI Insight Prompts
- *"Which user segments are at risk of churning based on engagement drop?"*
- *"What content types drive highest engagement during peak hours?"*
- *"Correlate engagement scores with purchase behavior"*

---

## 📱 Dashboard 3: SOCIAL MEDIA PERFORMANCE

### Hero KPIs
| KPI | Value | Trend |
|-----|-------|-------|
| **Total Mentions** | 1.1M | +32% YoY |
| **Monthly Reach** | 45M impressions | +28% |
| **Avg Sentiment** | 72/100 (Positive) | +5 pts |
| **Viral Posts** | 12 (>100K engagement) | +50% |

### Platform Performance
| Platform | Mentions | % Share | Sentiment | Best For |
|----------|----------|---------|-----------|----------|
| Twitter/X | 462K | 42% | 68 | Real-time, Match updates |
| Instagram | 385K | 35% | 78 | Visual, Fan content |
| TikTok | 198K | 18% | 75 | Youth, Viral potential |
| YouTube | 55K | 5% | 82 | Long-form, Highlights |

### Social ROI KPIs
| KPI | Value | Insight |
|-----|-------|---------|
| Social → Revenue Conversion | 3.8x ROI (FB) | Facebook best ROI |
| Campaign vs Organic | 45% / 55% | Healthy organic growth |
| Influencer Impact | 2.1x TikTok ROI | Influencer strategy working |
| Sentiment on Match Days | +15 pts | Positive correlation |

### AI Insight Prompts
- *"What topics generate most positive sentiment?"*
- *"Identify emerging negative trends before they escalate"*
- *"Which influencer campaigns drove most conversions?"*

---

## 🌐 Dashboard 4: WEB APP ANALYTICS

### Hero KPIs
| KPI | Value | Industry Avg |
|-----|-------|--------------|
| **Total Pageviews (2yr)** | 985K | - |
| **Unique Visitors** | 245K | - |
| **Bounce Rate** | 31.2% | 35-40% ✅ |
| **Conversion Rate** | 2.0% | 1.5% ✅ |
| **Avg Time on Page** | 49.1 sec | 45 sec ✅ |

### Page Performance
| Page | Traffic % | Conversion % | Action |
|------|-----------|--------------|--------|
| Home | 28% | 1.8% | Improve CTA |
| Shop | 22% | 2.4% | High performer |
| Matches | 18% | 0.8% | Add purchase prompts |
| Players | 15% | 0.5% | Content focus |
| News | 12% | 0.3% | Engagement focus |

### Device & Traffic KPIs
| Dimension | Split | Conversion |
|-----------|-------|------------|
| Mobile | 76% | 2.0% |
| Desktop | 24% | 1.5% |
| Direct | 40% | 2.1% |
| Google | 22% | 1.8% |
| Email | 5.5% | 3.2% ⭐ Highest |

### Conversion Funnel (5 Steps)
```
View (100%) → Browse (31%) → Add to Cart (24%) → Checkout (13%) → Purchase (2%)
```

### AI Insight Prompts
- *"What's causing checkout abandonment?"*
- *"Which traffic sources have best quality visitors?"*
- *"Recommend A/B tests for homepage optimization"*

---

## 🛒 Dashboard 5: E-COMMERCE PERFORMANCE

### Hero KPIs
| KPI | Value | Target |
|-----|-------|--------|
| **Total Orders** | 850K | 1M |
| **Unique Customers** | 180K | 200K |
| **Average Order Value** | 650 SAR | 700 SAR |
| **Cart Abandonment** | 35% | <30% |
| **Repeat Purchase Rate** | 28% | 35% |

### Product Performance
| Product | Units | Revenue | Margin |
|---------|-------|---------|--------|
| Team Jersey | 145K | 42.5M SAR | 55% |
| Merchandise Bundle | 98K | 18.2M SAR | 68% |
| Training Wear | 76K | 14.2M SAR | 52% |
| Accessories | 210K | 12.8M SAR | 75% |

### Order Insights
| KPI | Value | Insight |
|-----|-------|---------|
| Single-item Orders | 58% | Upsell opportunity |
| Multi-item Orders | 42% | Avg 2.3 items |
| Bundle Purchase AOV | 890 SAR | +53% vs single |
| Member vs Non-Member AOV | 780 vs 520 SAR | +50% member premium |

---

## 📺 Dashboard 6: OTT STREAMING

### Hero KPIs
| KPI | Value | Growth |
|-----|-------|--------|
| **Total Streams (2yr)** | 1.2M | +45% YoY |
| **Unique Viewers** | 285K | +38% |
| **Peak Concurrent** | 45K | Live matches |
| **Total Watch Hours** | 8.5M hrs | +52% |
| **Completion Rate** | 72% | Target: 80% |

### Content Performance
| Content Type | % Streams | Completion | Peak Time |
|--------------|-----------|------------|-----------|
| Live Matches | 52% | 85% | Match time |
| Archive | 24% | 68% | Next day |
| Training/BTS | 14% | 72% | Evening |
| Interviews | 10% | 65% | Weekend |

### Subscription Tiers
| Tier | % Subscribers | Price | Churn |
|------|---------------|-------|-------|
| Basic | 45% | 9.5 SAR/mo | 4.2% |
| Premium | 35% | 19 SAR/mo | 2.8% |
| VIP | 20% | 45 SAR/mo | 1.5% |

### Match Day Impact
- **Normal Day:** 3-5K streams
- **Match Day:** 25-35K streams (+500% spike)
- **Post-Match:** +40% next day highlights

---

## 🏟️ Dashboard 7: STADIUM & TICKETING

### Hero KPIs
| KPI | Value | Benchmark |
|-----|-------|-----------|
| **Total Matches** | 12 | Season |
| **Total Attendance** | 582K | 97% of target |
| **Avg per Match** | 48.5K | Capacity: 60K |
| **Capacity Utilization** | 80.8% | Target: 85% |
| **Attendance Rate** | 88% | (tickets used) |

### Ticket Revenue
| Type | Volume | Revenue | No-Show |
|------|--------|---------|---------|
| Season Tickets | 28K | 420K SAR | 5% |
| Premium Day | 25% | 312K SAR | 1.8% |
| Regular Day | 40% | 208K SAR | 2.2% |

### Attendance Drivers
| Factor | Impact |
|--------|--------|
| Derby Match | +60% attendance |
| Weekend | +40% vs weekday |
| Top Opponent | +25% |
| Weather (Rain) | -5% |

---

## ⭐ Dashboard 8: LOYALTY & RETENTION

### Hero KPIs
| KPI | Value | YoY Change |
|-----|-------|------------|
| **Total Members** | 485K | +27% |
| **Active (30 days)** | 60% | +5pp |
| **Monthly Churn** | 2.10% | -5% improved |
| **Avg Engagement** | 58/100 | +8 pts |

### Tier Distribution
| Tier | Members | % | Spend Multiple |
|------|---------|---|----------------|
| Free | 315.5K | 65% | 1x baseline |
| Silver | 121.3K | 25% | 1.8x |
| Gold | 38.8K | 8% | 2.5x |
| VIP | 9.7K | 2% | 3.2x |

### Retention Cohort Analysis
| Period | Retention |
|--------|-----------|
| M0 | 100% |
| M1 | 88% |
| M3 | 68% |
| M6 | 54% |
| M12 | 38% |
| M24 | 31% |

### Churn Risk Segments
| Segment | % of Members | Action |
|---------|--------------|--------|
| Big Spenders | 12-15% | VIP treatment |
| Regular | 35-40% | Engagement programs |
| Occasional | 40-45% | Re-activation campaigns |
| At-Risk | 8-12% | Urgent intervention |

---

## 🤖 AI-Powered Insights & Questions

### Cross-Dashboard Analysis Questions

**Customer Journey:**
- *"Show the complete journey of our top 100 customers across all touchpoints"*
- *"What percentage of website visitors become ticket buyers then loyalty members?"*

**Revenue Optimization:**
- *"Which fan segments have highest potential for upsell to Premium OTT?"*
- *"Predict which products will trend next month based on engagement patterns"*

**Churn Prevention:**
- *"Identify fans showing early churn signals across all platforms"*
- *"What engagement activities best prevent churn for Gold tier members?"*

**Match Day Intelligence:**
- *"What's the revenue multiplier effect on match days vs normal days?"*
- *"How does stadium attendance correlate with next-week merchandise sales?"*

**Sentiment & Brand:**
- *"Alert me when sentiment drops below 60 on any platform"*
- *"What topics drove our viral posts this quarter?"*

---

## 🚀 Recommended Dashboard Layout

### Executive Summary Dashboard
1. **Revenue Ticker** - Real-time revenue counter
2. **DAU Gauge** - Current daily active users
3. **Sentiment Meter** - Live social sentiment
4. **Match Day Countdown** - Next event timer
5. **Top 5 KPI Cards** - Revenue, Users, Conversion, Churn, NPS

### Deep Dive Dashboards (8 total)
Each with:
- 3-5 Hero KPIs (large number cards)
- 2-3 Trend charts (line/area)
- 1-2 Breakdown charts (pie/bar)
- 1 Comparison table
- AI Insight panel

---

*Document Generated: December 2025*
*Data Source: Al-Raid CORTEX DuckDB*


