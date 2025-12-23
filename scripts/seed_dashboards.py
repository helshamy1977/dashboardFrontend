#!/usr/bin/env python3
"""
Al-Raid CORTEX Dashboard Seeder
Programmatically creates all dashboards with impressive KPIs
"""

import json
import time
import urllib.request
import urllib.error

API_BASE = "http://127.0.0.1:8000"
DATA_SOURCE_ID = 13  # SPL-DuckDB

def api_get(endpoint):
    """GET request helper"""
    try:
        req = urllib.request.Request(f"{API_BASE}{endpoint}")
        with urllib.request.urlopen(req, timeout=10) as resp:
            return json.loads(resp.read().decode())
    except Exception as e:
        print(f"GET Error: {e}")
        return None

def api_post(endpoint, data):
    """POST request helper"""
    try:
        req = urllib.request.Request(
            f"{API_BASE}{endpoint}",
            data=json.dumps(data).encode('utf-8'),
            headers={'Content-Type': 'application/json'},
            method='POST'
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, {"error": e.read().decode()}
    except Exception as e:
        return 500, {"error": str(e)}

# Color palette
COLORS = {
    "blue": "#3b82f6",
    "green": "#22c55e", 
    "orange": "#f97316",
    "purple": "#a855f7",
    "red": "#ef4444",
    "teal": "#14b8a6",
    "pink": "#ec4899",
    "cyan": "#06b6d4",
    "yellow": "#eab308",
    "gray": "#64748b"
}

def create_dashboard(name, description=""):
    """Create a new dashboard"""
    status, data = api_post("/api/projects/1/dashboards", {
        "name": name,
        "description": description
    })
    if status in [200, 201]:
        print(f"  Created dashboard: {name} (ID: {data.get('id')})")
        return data.get("id")
    else:
        print(f"  Error creating {name}: {data}")
        return None

def create_widget(dashboard_id, title, sql, chart_type="bar", color="#3b82f6", 
                  pos_x=0, pos_y=0, width=6, height=4, description=""):
    """Create a widget on a dashboard"""
    payload = {
        "title": title,
        "description": description,
        "chart_type": chart_type,
        "data_source_id": DATA_SOURCE_ID,
        "visual_json": {
            "mode": "sql",
            "raw_sql": sql
        },
        "config_json": {
            "color": color,
            "colors": [color, COLORS["green"], COLORS["orange"], COLORS["purple"], COLORS["teal"]],
            "format": "number",
            "showChart": True,
            "showTable": True,
            "filterMappings": []
        },
        "pos_x": pos_x,
        "pos_y": pos_y,
        "width": width,
        "height": height
    }
    
    status, data = api_post(f"/api/dashboards/{dashboard_id}/widgets", payload)
    if status == 201:
        print(f"    + {title} ({chart_type})")
        return True
    else:
        error_msg = str(data)[:100] if data else "Unknown error"
        print(f"    ! Error: {title} - {error_msg}")
        return False

def seed_social_media_dashboard():
    """Dashboard 3: Social Media Performance"""
    print("\n=== SOCIAL MEDIA PERFORMANCE ===")
    
    # Check if exists
    dashboards = api_get("/api/dashboards-list") or []
    existing = next((d for d in dashboards if "SOCIAL" in d["name"].upper()), None)
    
    if existing and existing.get("widgets_count", 0) >= 6:
        print("  Already has widgets, skipping...")
        return existing["id"]
    
    dashboard_id = existing["id"] if existing else create_dashboard("SOCIAL MEDIA PERFORMANCE", "Social media engagement and reach analytics")
    if not dashboard_id:
        return None
    
    # Uses social_mentions table (actual DuckDB table)
    widgets = [
        # Row 1: KPIs
        ("Total Reach", "SELECT SUM(reach) as total_reach FROM social_mentions", "kpi", COLORS["blue"], 0, 0, 3, 3),
        ("Total Engagement", "SELECT SUM(engagement + shares) as total_engagement FROM social_mentions", "kpi", COLORS["green"], 3, 0, 3, 3),
        ("Avg Sentiment Score", "SELECT ROUND(AVG(sentiment_score), 1) as avg_sentiment FROM social_mentions", "kpi", COLORS["orange"], 6, 0, 3, 3),
        ("Total Mentions", "SELECT COUNT(*) as total_mentions FROM social_mentions", "kpi", COLORS["purple"], 9, 0, 3, 3),
        
        # Row 2: Charts
        ("Mentions by Platform", """
SELECT social_platform, COUNT(*) as mentions 
FROM social_mentions 
GROUP BY social_platform 
ORDER BY mentions DESC""", "pie", COLORS["blue"], 0, 3, 6, 5),
        
        ("Engagement Trend", """
SELECT strftime('%Y-%m', mention_date) as month, 
       SUM(engagement + shares) as engagement
FROM social_mentions 
GROUP BY month 
ORDER BY month""", "line", COLORS["teal"], 6, 3, 6, 5),
        
        # Row 3: More insights
        ("Sentiment Distribution", """
SELECT sentiment, COUNT(*) as mentions
FROM social_mentions 
GROUP BY sentiment 
ORDER BY mentions DESC""", "bar", COLORS["pink"], 0, 8, 6, 5),
        
        ("Top Topics", """
SELECT topic, SUM(engagement) as total_engagement, COUNT(*) as mentions
FROM social_mentions 
GROUP BY topic 
ORDER BY total_engagement DESC 
LIMIT 10""", "bar", COLORS["cyan"], 6, 8, 6, 5),
    ]
    
    for w in widgets:
        create_widget(dashboard_id, *w)
    
    return dashboard_id

def seed_ott_streaming_dashboard():
    """Dashboard 4: OTT Streaming Analytics"""
    print("\n=== OTT STREAMING ANALYTICS ===")
    
    dashboard_id = create_dashboard("OTT STREAMING ANALYTICS", "Video streaming performance and viewer behavior")
    if not dashboard_id:
        return None
    
    widgets = [
        # Row 1: KPIs
        ("Total Streams", "SELECT COUNT(*) as total_streams FROM ott_streams", "kpi", COLORS["blue"], 0, 0, 3, 3),
        ("Unique Viewers", "SELECT COUNT(DISTINCT viewer_id) as unique_viewers FROM ott_streams", "kpi", COLORS["green"], 3, 0, 3, 3),
        ("Completion Rate", "SELECT ROUND(100.0 * SUM(CASE WHEN completed THEN 1 ELSE 0 END) / COUNT(*), 1) as completion_pct FROM ott_streams", "kpi", COLORS["orange"], 6, 0, 3, 3),
        ("Avg Watch Time (min)", "SELECT ROUND(AVG(watch_duration_seconds) / 60, 1) as avg_watch_min FROM ott_streams", "kpi", COLORS["purple"], 9, 0, 3, 3),
        
        # Row 2: Charts
        ("Streams by Content Type", """
SELECT content_type, COUNT(*) as streams 
FROM ott_streams 
GROUP BY content_type 
ORDER BY streams DESC""", "pie", COLORS["blue"], 0, 3, 6, 5),
        
        ("Streams by Device", """
SELECT device_type, COUNT(*) as streams 
FROM ott_streams 
GROUP BY device_type 
ORDER BY streams DESC""", "donut", COLORS["teal"], 6, 3, 6, 5),
        
        # Row 3
        ("Top Content by Views", """
SELECT content_title, COUNT(*) as views, 
       ROUND(AVG(watch_duration_seconds)/60, 1) as avg_watch_min
FROM ott_streams 
GROUP BY content_title 
ORDER BY views DESC 
LIMIT 10""", "bar", COLORS["pink"], 0, 8, 6, 5),
        
        ("Quality Issues by Device", """
SELECT device_type,
       SUM(quality_issues) as issues,
       SUM(buffering_events) as buffering
FROM ott_streams 
GROUP BY device_type 
ORDER BY issues DESC""", "bar", COLORS["red"], 6, 8, 6, 5),
        
        # Row 4
        ("Match Day vs Regular Viewing", """
SELECT CASE WHEN is_match_day THEN 'Match Day' ELSE 'Regular Day' END as day_type,
       COUNT(*) as streams,
       ROUND(AVG(watch_duration_seconds)/60, 1) as avg_duration
FROM ott_streams 
GROUP BY is_match_day""", "bar", COLORS["green"], 0, 13, 6, 5),
        
        ("Streaming by Region", """
SELECT region, COUNT(*) as streams 
FROM ott_streams 
GROUP BY region 
ORDER BY streams DESC""", "pie", COLORS["cyan"], 6, 13, 6, 5),
    ]
    
    for w in widgets:
        create_widget(dashboard_id, *w)
    
    return dashboard_id

def seed_stadium_ticketing_dashboard():
    """Dashboard 5: Stadium & Ticketing"""
    print("\n=== STADIUM & TICKETING ===")
    
    dashboard_id = create_dashboard("STADIUM & TICKETING", "Match attendance and ticketing analytics")
    if not dashboard_id:
        return None
    
    widgets = [
        # Row 1: KPIs
        ("Total Attendance", "SELECT SUM(tickets_sold) as total_attendance FROM attendance", "kpi", COLORS["blue"], 0, 0, 3, 3),
        ("Total Matches", "SELECT COUNT(DISTINCT match_id) as total_matches FROM attendance", "kpi", COLORS["green"], 3, 0, 3, 3),
        ("Avg Attendance", "SELECT ROUND(AVG(tickets_sold), 0) as avg_attendance FROM attendance", "kpi", COLORS["orange"], 6, 0, 3, 3),
        ("Avg Ticket Price", "SELECT ROUND(AVG(avg_ticket_price), 2) as avg_price FROM attendance", "kpi", COLORS["purple"], 9, 0, 3, 3),
        
        # Row 2
        ("Attendance by Ticket Type", """
SELECT ticket_type, SUM(tickets_sold) as tickets 
FROM attendance 
GROUP BY ticket_type 
ORDER BY tickets DESC""", "pie", COLORS["blue"], 0, 3, 6, 5),
        
        ("Revenue by Match", """
SELECT match_id, 
       SUM(tickets_sold * avg_ticket_price) as revenue
FROM attendance 
GROUP BY match_id 
ORDER BY revenue DESC 
LIMIT 10""", "bar", COLORS["green"], 6, 3, 6, 5),
        
        # Row 3
        ("Attendance by Zone", """
SELECT zone, SUM(tickets_sold) as attendance 
FROM attendance 
GROUP BY zone 
ORDER BY attendance DESC""", "bar", COLORS["teal"], 0, 8, 6, 5),
        
        ("VIP vs Regular Attendance", """
SELECT CASE WHEN ticket_type LIKE '%VIP%' THEN 'VIP' ELSE 'Regular' END as category,
       SUM(tickets_sold) as tickets
FROM attendance 
GROUP BY category""", "donut", COLORS["pink"], 6, 8, 6, 5),
        
        # Row 4
        ("Capacity Utilization", """
SELECT match_id,
       ROUND(100.0 * tickets_sold / NULLIF(stadium_capacity, 0), 1) as utilization_pct
FROM attendance 
ORDER BY utilization_pct DESC 
LIMIT 10""", "bar", COLORS["orange"], 0, 13, 12, 5),
    ]
    
    for w in widgets:
        create_widget(dashboard_id, *w)
    
    return dashboard_id

def seed_loyalty_dashboard():
    """Dashboard 6: Loyalty & Retention"""
    print("\n=== LOYALTY & RETENTION ===")
    
    dashboard_id = create_dashboard("LOYALTY & RETENTION", "Fan loyalty program and retention analytics")
    if not dashboard_id:
        return None
    
    widgets = [
        # Row 1: KPIs
        ("Total Members", "SELECT COUNT(*) as total_members FROM loyalty_members", "kpi", COLORS["blue"], 0, 0, 3, 3),
        ("Active Members", "SELECT COUNT(*) as active FROM loyalty_members WHERE status = 'active'", "kpi", COLORS["green"], 3, 0, 3, 3),
        ("Avg Lifetime Value", "SELECT ROUND(AVG(lifetime_value), 2) as avg_ltv FROM loyalty_members", "kpi", COLORS["orange"], 6, 0, 3, 3),
        ("Avg Points Balance", "SELECT ROUND(AVG(points_balance), 0) as avg_points FROM loyalty_members", "kpi", COLORS["purple"], 9, 0, 3, 3),
        
        # Row 2
        ("Members by Tier", """
SELECT tier, COUNT(*) as members 
FROM loyalty_members 
GROUP BY tier 
ORDER BY members DESC""", "pie", COLORS["blue"], 0, 3, 6, 5),
        
        ("Members by Status", """
SELECT status, COUNT(*) as members 
FROM loyalty_members 
GROUP BY status""", "donut", COLORS["green"], 6, 3, 6, 5),
        
        # Row 3
        ("Top Members by LTV", """
SELECT fan_id, 
       tier,
       lifetime_value,
       points_balance
FROM loyalty_members 
ORDER BY lifetime_value DESC 
LIMIT 10""", "bar", COLORS["teal"], 0, 8, 6, 5),
        
        ("Points Distribution by Tier", """
SELECT tier,
       SUM(points_balance) as total_points,
       AVG(points_balance) as avg_points
FROM loyalty_members 
GROUP BY tier 
ORDER BY total_points DESC""", "bar", COLORS["pink"], 6, 8, 6, 5),
        
        # Row 4
        ("Lifetime Value by Tier", """
SELECT tier,
       ROUND(AVG(lifetime_value), 2) as avg_ltv,
       ROUND(SUM(lifetime_value), 2) as total_ltv
FROM loyalty_members 
GROUP BY tier 
ORDER BY avg_ltv DESC""", "bar", COLORS["orange"], 0, 13, 12, 5),
    ]
    
    for w in widgets:
        create_widget(dashboard_id, *w)
    
    return dashboard_id

def seed_ecommerce_dashboard():
    """Dashboard 7: E-commerce & Merchandise"""
    print("\n=== E-COMMERCE & MERCHANDISE ===")
    
    dashboard_id = create_dashboard("E-COMMERCE & MERCHANDISE", "Online store and merchandise sales analytics")
    if not dashboard_id:
        return None
    
    # Uses amount_sar column (actual DuckDB column name)
    widgets = [
        # Row 1: KPIs
        ("Total Revenue", "SELECT ROUND(SUM(amount_sar), 2) as revenue FROM purchases_2025 WHERE payment_successful = true", "kpi", COLORS["green"], 0, 0, 3, 3),
        ("Total Orders", "SELECT COUNT(*) as orders FROM purchases_2025 WHERE payment_successful = true", "kpi", COLORS["blue"], 3, 0, 3, 3),
        ("Avg Order Value", "SELECT ROUND(AVG(amount_sar), 2) as aov FROM purchases_2025 WHERE payment_successful = true", "kpi", COLORS["orange"], 6, 0, 3, 3),
        ("Conversion Rate", "SELECT ROUND(100.0 * SUM(CASE WHEN payment_successful THEN 1 ELSE 0 END) / COUNT(*), 1) as conv_rate FROM purchases_2025", "kpi", COLORS["purple"], 9, 0, 3, 3),
        
        # Row 2
        ("Revenue by Category", """
SELECT product_category, 
       ROUND(SUM(amount_sar), 2) as revenue
FROM purchases_2025 
WHERE payment_successful = true
GROUP BY product_category 
ORDER BY revenue DESC""", "pie", COLORS["blue"], 0, 3, 6, 5),
        
        ("Orders by Payment Method", """
SELECT payment_method, COUNT(*) as orders 
FROM purchases_2025 
WHERE payment_successful = true
GROUP BY payment_method 
ORDER BY orders DESC""", "donut", COLORS["teal"], 6, 3, 6, 5),
        
        # Row 3
        ("Top Products by Revenue", """
SELECT product_name, 
       ROUND(SUM(amount_sar), 2) as revenue,
       SUM(quantity) as units_sold
FROM purchases_2025 
WHERE payment_successful = true
GROUP BY product_name 
ORDER BY revenue DESC 
LIMIT 10""", "bar", COLORS["green"], 0, 8, 6, 5),
        
        ("Revenue Trend", """
SELECT purchase_month as month,
       ROUND(SUM(amount_sar), 2) as revenue
FROM purchases_2025 
WHERE payment_successful = true
GROUP BY purchase_month 
ORDER BY purchase_month""", "line", COLORS["pink"], 6, 8, 6, 5),
        
        # Row 4
        ("Revenue by Region", """
SELECT region, 
       ROUND(SUM(amount_sar), 2) as revenue,
       COUNT(*) as orders
FROM purchases_2025 
WHERE payment_successful = true
GROUP BY region 
ORDER BY revenue DESC""", "bar", COLORS["cyan"], 0, 13, 12, 5),
    ]
    
    for w in widgets:
        create_widget(dashboard_id, *w)
    
    return dashboard_id

def seed_fan_demographics_dashboard():
    """Dashboard 8: Fan Demographics & Insights"""
    print("\n=== FAN DEMOGRAPHICS & INSIGHTS ===")
    
    dashboard_id = create_dashboard("FAN DEMOGRAPHICS", "Fan base demographics and behavioral insights")
    if not dashboard_id:
        return None
    
    widgets = [
        # Row 1: KPIs
        ("Total Fans", "SELECT COUNT(*) as total_fans FROM dim_fans", "kpi", COLORS["blue"], 0, 0, 3, 3),
        ("Active Fans (30d)", "SELECT COUNT(*) as active FROM dim_fans WHERE last_activity_date > CURRENT_DATE - INTERVAL '30 days'", "kpi", COLORS["green"], 3, 0, 3, 3),
        ("Avg Fan Score", "SELECT ROUND(AVG(fan_score), 1) as avg_score FROM dim_fans", "kpi", COLORS["orange"], 6, 0, 3, 3),
        ("New Fans (This Month)", "SELECT COUNT(*) as new_fans FROM dim_fans WHERE registration_date >= DATE_TRUNC('month', CURRENT_DATE)", "kpi", COLORS["purple"], 9, 0, 3, 3),
        
        # Row 2
        ("Fans by Region", """
SELECT region, COUNT(*) as fans 
FROM dim_fans 
GROUP BY region 
ORDER BY fans DESC""", "pie", COLORS["blue"], 0, 3, 6, 5),
        
        ("Fans by Age Group", """
SELECT age_group, COUNT(*) as fans 
FROM dim_fans 
GROUP BY age_group 
ORDER BY fans DESC""", "bar", COLORS["teal"], 6, 3, 6, 5),
        
        # Row 3
        ("Gender Distribution", """
SELECT gender, COUNT(*) as fans 
FROM dim_fans 
GROUP BY gender""", "donut", COLORS["pink"], 0, 8, 6, 5),
        
        ("Fan Score Distribution", """
SELECT CASE 
         WHEN fan_score >= 80 THEN 'Super Fans (80+)'
         WHEN fan_score >= 60 THEN 'Engaged (60-79)'
         WHEN fan_score >= 40 THEN 'Casual (40-59)'
         ELSE 'New/Low (0-39)'
       END as segment,
       COUNT(*) as fans
FROM dim_fans 
GROUP BY segment 
ORDER BY fans DESC""", "bar", COLORS["orange"], 6, 8, 6, 5),
        
        # Row 4
        ("Fan Registration Trend", """
SELECT strftime('%Y-%m', registration_date) as month,
       COUNT(*) as new_fans
FROM dim_fans 
GROUP BY month 
ORDER BY month 
LIMIT 12""", "area", COLORS["green"], 0, 13, 12, 5),
    ]
    
    for w in widgets:
        create_widget(dashboard_id, *w)
    
    return dashboard_id

def seed_operations_dashboard():
    """Dashboard 9: Operations & Performance"""
    print("\n=== OPERATIONS & PERFORMANCE ===")
    
    dashboard_id = create_dashboard("OPERATIONS DASHBOARD", "Operational metrics and system performance")
    if not dashboard_id:
        return None
    
    widgets = [
        # Row 1: KPIs
        ("Total Events", "SELECT COUNT(*) as total_events FROM fan_events", "kpi", COLORS["blue"], 0, 0, 3, 3),
        ("Unique Sessions", "SELECT COUNT(DISTINCT session_id) as sessions FROM fan_events", "kpi", COLORS["green"], 3, 0, 3, 3),
        ("Avg Session Duration", "SELECT ROUND(AVG(session_duration_seconds)/60, 1) as avg_min FROM fan_events", "kpi", COLORS["orange"], 6, 0, 3, 3),
        ("Avg Engagement Score", "SELECT ROUND(AVG(engagement_depth_score), 1) as avg_score FROM fan_events", "kpi", COLORS["purple"], 9, 0, 3, 3),
        
        # Row 2
        ("Events by Type", """
SELECT event_type, COUNT(*) as events 
FROM fan_events 
GROUP BY event_type 
ORDER BY events DESC 
LIMIT 10""", "bar", COLORS["blue"], 0, 3, 6, 5),
        
        ("Events by Category", """
SELECT event_category, COUNT(*) as events 
FROM fan_events 
GROUP BY event_category 
ORDER BY events DESC""", "pie", COLORS["teal"], 6, 3, 6, 5),
        
        # Row 3
        ("Device Distribution", """
SELECT device_type, COUNT(*) as events 
FROM fan_events 
GROUP BY device_type 
ORDER BY events DESC""", "donut", COLORS["pink"], 0, 8, 6, 5),
        
        ("Engagement by Region", """
SELECT region,
       ROUND(AVG(engagement_depth_score), 1) as avg_engagement,
       COUNT(DISTINCT fan_id) as unique_fans
FROM fan_events 
GROUP BY region 
ORDER BY avg_engagement DESC""", "bar", COLORS["green"], 6, 8, 6, 5),
        
        # Row 4
        ("New vs Returning Users", """
SELECT CASE WHEN is_new_user THEN 'New User' ELSE 'Returning' END as user_type,
       COUNT(*) as events,
       ROUND(AVG(engagement_depth_score), 1) as avg_engagement
FROM fan_events 
GROUP BY is_new_user""", "bar", COLORS["orange"], 0, 13, 6, 5),
        
        ("Events by Prayer Period", """
SELECT prayer_period, COUNT(*) as events 
FROM fan_events 
WHERE prayer_period IS NOT NULL
GROUP BY prayer_period 
ORDER BY events DESC""", "bar", COLORS["cyan"], 6, 13, 6, 5),
    ]
    
    for w in widgets:
        create_widget(dashboard_id, *w)
    
    return dashboard_id

def seed_executive_summary():
    """Dashboard 10: Executive Summary (Cross-Dashboard KPIs)"""
    print("\n=== EXECUTIVE SUMMARY ===")
    
    dashboard_id = create_dashboard("EXECUTIVE SUMMARY", "High-level KPIs across all business areas")
    if not dashboard_id:
        return None
    
    # Uses correct column names: amount_sar for purchases, social_mentions for social
    widgets = [
        # Row 1: Top KPIs
        ("Total Revenue", "SELECT ROUND(SUM(amount_sar), 0) as revenue FROM purchases_2025 WHERE payment_successful = true", "kpi", COLORS["green"], 0, 0, 4, 3),
        ("Total Fans", "SELECT COUNT(*) as fans FROM dim_fans", "kpi", COLORS["blue"], 4, 0, 4, 3),
        ("Total Streams", "SELECT COUNT(*) as streams FROM ott_streams", "kpi", COLORS["purple"], 8, 0, 4, 3),
        
        # Row 2: Secondary KPIs
        ("Stadium Attendance", "SELECT SUM(tickets_sold) as attendance FROM attendance", "kpi", COLORS["orange"], 0, 3, 3, 3),
        ("Loyalty Members", "SELECT COUNT(*) as members FROM loyalty_members", "kpi", COLORS["teal"], 3, 3, 3, 3),
        ("Social Reach", "SELECT SUM(reach) as total_reach FROM social_mentions", "kpi", COLORS["pink"], 6, 3, 3, 3),
        ("Fan Events", "SELECT COUNT(*) as events FROM fan_events", "kpi", COLORS["cyan"], 9, 3, 3, 3),
        
        # Row 3: Charts
        ("Revenue by Category", """
SELECT product_category, ROUND(SUM(amount_sar), 0) as revenue
FROM purchases_2025 
WHERE payment_successful = true
GROUP BY product_category 
ORDER BY revenue DESC""", "pie", COLORS["green"], 0, 6, 4, 5),
        
        ("Fan Distribution by Region", """
SELECT region, COUNT(*) as fans 
FROM dim_fans 
GROUP BY region 
ORDER BY fans DESC""", "bar", COLORS["blue"], 4, 6, 4, 5),
        
        ("OTT Content Performance", """
SELECT content_type, COUNT(*) as streams 
FROM ott_streams 
GROUP BY content_type 
ORDER BY streams DESC""", "donut", COLORS["purple"], 8, 6, 4, 5),
        
        # Row 4: Trends
        ("Monthly Revenue Trend", """
SELECT purchase_month as month,
       ROUND(SUM(amount_sar), 0) as revenue
FROM purchases_2025 
WHERE payment_successful = true
GROUP BY purchase_month 
ORDER BY purchase_month""", "area", COLORS["green"], 0, 11, 6, 5),
        
        ("Engagement Trend", """
SELECT strftime('%Y-%m', event_date) as month,
       COUNT(*) as events,
       ROUND(AVG(engagement_depth_score), 1) as avg_engagement
FROM fan_events 
GROUP BY month 
ORDER BY month""", "line", COLORS["orange"], 6, 11, 6, 5),
    ]
    
    for w in widgets:
        create_widget(dashboard_id, *w)
    
    return dashboard_id

def main():
    print("=" * 50)
    print("  AL-RAID CORTEX DASHBOARD SEEDER")
    print("=" * 50)
    print(f"\nAPI: {API_BASE}")
    print(f"Data Source: {DATA_SOURCE_ID} (SPL-DuckDB)")
    print("-" * 50)
    
    # Check API connectivity
    dashboards = api_get("/api/dashboards-list")
    if dashboards is None:
        print("ERROR: Cannot connect to API")
        return
    print(f"Connected! Found {len(dashboards)} existing dashboards\n")
    
    # Seed all dashboards
    results = []
    
    results.append(("Social Media", seed_social_media_dashboard()))
    results.append(("OTT Streaming", seed_ott_streaming_dashboard()))
    results.append(("Stadium & Ticketing", seed_stadium_ticketing_dashboard()))
    results.append(("Loyalty & Retention", seed_loyalty_dashboard()))
    results.append(("E-commerce", seed_ecommerce_dashboard()))
    results.append(("Fan Demographics", seed_fan_demographics_dashboard()))
    results.append(("Operations", seed_operations_dashboard()))
    results.append(("Executive Summary", seed_executive_summary()))
    
    # Summary
    print("\n" + "=" * 50)
    print("  SEEDING COMPLETE")
    print("=" * 50)
    for name, dashboard_id in results:
        status = f"ID: {dashboard_id}" if dashboard_id else "FAILED"
        print(f"  {name}: {status}")
    
    print("\nRefresh your browser to see all dashboards!")

if __name__ == "__main__":
    main()

