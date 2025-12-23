# Al-Raid CORTEX - DuckDB Query Reference

## 💰 REVENUE QUERIES

### Total Revenue Overview
```sql
SELECT 
    ROUND(SUM(amount_sar), 0) as total_revenue,
    ROUND(SUM(CASE WHEN purchase_year = 2025 THEN amount_sar ELSE 0 END), 0) as revenue_2025,
    ROUND((SUM(CASE WHEN purchase_year = 2025 THEN amount_sar END) / 
           SUM(CASE WHEN purchase_year = 2024 THEN amount_sar END) - 1) * 100, 1) as yoy_growth
FROM d1_fact_purchases_2yr
WHERE payment_successful = true AND refund_flag = false;
```

### Revenue by Category
```sql
SELECT product_category, ROUND(SUM(amount_sar), 0) as revenue,
       ROUND(SUM(amount_sar) * 100.0 / SUM(SUM(amount_sar)) OVER (), 1) as pct
FROM d1_fact_purchases_2yr WHERE payment_successful = true
GROUP BY product_category ORDER BY revenue DESC;
```

### Monthly Trend
```sql
SELECT month, total_revenue_sar, net_revenue_sar, merchandise_revenue_sar, tickets_revenue_sar
FROM d1_fact_monthly_revenue_2yr ORDER BY month;
```

## 🔥 ENGAGEMENT QUERIES

### DAU/MAU
```sql
SELECT COUNT(DISTINCT fan_id) as dau, AVG(engagement_score) as avg_engagement
FROM d2_fact_events WHERE event_date = (SELECT MAX(event_date) FROM d2_fact_events);
```

### Platform Split
```sql
SELECT platform, COUNT(*) as events, COUNT(DISTINCT fan_id) as fans
FROM d2_fact_events GROUP BY platform ORDER BY events DESC;
```

## 📱 SOCIAL QUERIES

### Platform Performance
```sql
SELECT platform, COUNT(*) as mentions, SUM(reach) as reach, ROUND(AVG(sentiment_score), 1) as sentiment
FROM d3_fact_social_mentions GROUP BY platform ORDER BY mentions DESC;
```

## 🏟️ STADIUM QUERIES

### Attendance Overview
```sql
SELECT SUM(attendance) as total, ROUND(AVG(capacity_utilization_pct), 1) as avg_util, SUM(revenue_sar) as revenue
FROM d7_fact_attendance;
```

## ⭐ LOYALTY QUERIES

### Tier Distribution
```sql
SELECT loyalty_tier, COUNT(*) as members, ROUND(AVG(lifetime_spend_sar), 0) as avg_spend
FROM d8_dim_loyalty_members_2yr GROUP BY loyalty_tier;
```

### 360° Fan View (Cross-Dashboard)
```sql
SELECT lm.fan_id, lm.loyalty_tier, lm.lifetime_spend_sar,
       COUNT(DISTINCT p.transaction_id) as purchases,
       COUNT(DISTINCT s.stream_id) as streams,
       COUNT(DISTINCT t.ticket_id) as tickets
FROM d8_dim_loyalty_members_2yr lm
LEFT JOIN d1_fact_purchases_2yr p ON lm.fan_id = p.fan_id
LEFT JOIN d6_fact_streams_2yr s ON lm.fan_id = s.fan_id
LEFT JOIN d7_fact_tickets t ON lm.fan_id = t.fan_id
GROUP BY lm.fan_id, lm.loyalty_tier, lm.lifetime_spend_sar
ORDER BY lm.lifetime_spend_sar DESC LIMIT 100;
```


