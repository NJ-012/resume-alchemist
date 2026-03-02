"use client";
import React, { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Card } from "@/components/ui/Card";
import { motion } from "framer-motion";

const INDUSTRIES = [
    { id: "full_stack", label: "Full Stack", icon: "💻" },
    { id: "data_science", label: "Data Science", icon: "📊" },
    { id: "cybersecurity", label: "Cybersecurity", icon: "🛡️" },
    { id: "ai_ml", label: "AI / ML", icon: "🤖" },
    { id: "ux_design", label: "UX Design", icon: "✨" },
    { id: "devops", label: "DevOps", icon: "⚙️" },
];

export default function MarketPulsePage() {
    const [activeTab, setActiveTab] = useState(INDUSTRIES[0].id);
    const [marketData, setMarketData] = useState<any>(null);
    const [userCoverage, setUserCoverage] = useState<any>(null); // Mocked for now

    const barChartRef = useRef<HTMLDivElement>(null);
    const radarChartRef = useRef<SVGSVGElement>(null);

    useEffect(() => {
        // Fetch mock market data based on tab
        // Fallback if backend /api/market/{industry} isn't fully mocked yet
        const fetchMarketData = async () => {
            try {
                const res = await fetch(`http://localhost:8000/api/market/${activeTab}`);
                if (res.ok) {
                    const data = await res.json();
                    setMarketData(data);
                } else {
                    generateFallbackData();
                }
            } catch (e) {
                generateFallbackData();
            }
        };
        fetchMarketData();
    }, [activeTab]);

    const generateFallbackData = () => {
        // Fallback data for D3 charts
        setMarketData({
            trending_keywords: [
                { name: "React", freq: 85 },
                { name: "TypeScript", freq: 72 },
                { name: "Node.js", freq: 68 },
                { name: "PostgreSQL", freq: 55 },
                { name: "Docker", freq: 40 },
            ],
            salary_signals: [
                { title: "React", desc: "appears in 85% of JDs" },
                { title: "TypeScript", desc: "avg +$12k/yr salary impact" },
                { title: "Docker", desc: "required in 40% of listings" },
            ]
        });
        setUserCoverage({
            dimensions: [
                { axis: "Frontend", value: 80, avg: 60 },
                { axis: "Backend", value: 50, avg: 70 },
                { axis: "Database", value: 60, avg: 50 },
                { axis: "DevOps", value: 30, avg: 40 },
                { axis: "Testing", value: 20, avg: 45 },
                { axis: "Architecture", value: 40, avg: 55 },
                { axis: "Security", value: 10, avg: 30 },
                { axis: "Agile", value: 90, avg: 85 },
            ]
        });
    };

    // Render Bar Chart
    useEffect(() => {
        if (!marketData || !barChartRef.current) return;

        const data = marketData.trending_keywords;
        d3.select(barChartRef.current).selectAll("*").remove();

        const margin = { top: 20, right: 30, bottom: 40, left: 90 };
        const width = barChartRef.current.clientWidth - margin.left - margin.right;
        const height = 300 - margin.top - margin.bottom;

        const svg = d3.select(barChartRef.current)
            .append("svg")
            .attr("width", width + margin.left + margin.right)
            .attr("height", height + margin.top + margin.bottom)
            .append("g")
            .attr("transform", `translate(${margin.left},${margin.top})`);

        const x = d3.scaleLinear()
            .domain([0, 100])
            .range([0, width]);

        const y = d3.scaleBand()
            .range([0, height])
            .domain(data.map((d: any) => d.name))
            .padding(0.2);

        // Y Axis
        svg.append("g")
            .call(d3.axisLeft(y).tickSize(0))
            .select(".domain").remove();

        svg.selectAll(".tick text")
            .attr("fill", "#A0A0C0")
            .attr("font-family", "JetBrains Mono")
            .attr("font-size", "12px");

        // Bars
        // Bars animate from width 0 on mount.
        svg.selectAll("myRect")
            .data(data)
            .enter()
            .append("rect")
            .attr("x", x(0))
            .attr("y", (d: any) => y(d.name) as number)
            .attr("width", 0)
            .attr("height", y.bandwidth())
            .attr("fill", "#C9A84C")
            .attr("rx", 4)
            .transition()
            .duration(1000)
            .attr("width", (d: any) => x(d.freq));

        // Labels
        svg.selectAll("myLabel")
            .data(data)
            .enter()
            .append("text")
            .attr("x", (d: any) => x(d.freq) + 5)
            .attr("y", (d: any) => (y(d.name) as number) + y.bandwidth() / 2 + 4)
            .text((d: any) => `${d.freq}%`)
            .attr("fill", "#E8E8F0")
            .attr("font-family", "JetBrains Mono")
            .attr("font-size", "10px")
            .style("opacity", 0)
            .transition()
            .delay(1000)
            .duration(500)
            .style("opacity", 1);

    }, [marketData]);

    // Render Radar Chart
    useEffect(() => {
        if (!userCoverage || !radarChartRef.current) return;

        const data = userCoverage.dimensions;
        d3.select(radarChartRef.current).selectAll("*").remove();

        const width = 300;
        const height = 300;
        const margin = 40;
        const radius = Math.min(width, height) / 2 - margin;
        const angleSlice = (Math.PI * 2) / data.length;

        const svg = d3.select(radarChartRef.current)
            .attr("width", width)
            .attr("height", height)
            .append("g")
            .attr("transform", `translate(${width / 2},${height / 2})`);

        const rScale = d3.scaleLinear()
            .range([0, radius])
            .domain([0, 100]);

        // Draw circular grid
        const axisGrid = svg.append("g").attr("class", "axisWrapper");
        [20, 40, 60, 80, 100].forEach((level) => {
            axisGrid.append("circle")
                .attr("r", rScale(level))
                .attr("class", "gridCircle")
                .style("fill", "none")
                .style("stroke", "#1E1E3A")
                .style("stroke-dasharray", "3,3");
        });

        // Draw axes
        const axis = axisGrid.selectAll(".axis")
            .data(data)
            .enter()
            .append("g")
            .attr("class", "axis");

        axis.append("line")
            .attr("x1", 0)
            .attr("y1", 0)
            .attr("x2", (d: any, i) => rScale(100) * Math.cos(angleSlice * i - Math.PI / 2))
            .attr("y2", (d: any, i) => rScale(100) * Math.sin(angleSlice * i - Math.PI / 2))
            .attr("class", "line")
            .style("stroke", "#1E1E3A")
            .style("stroke-width", "1px");

        axis.append("text")
            .attr("class", "legend")
            .style("font-size", "10px")
            .attr("text-anchor", "middle")
            .attr("dy", "0.35em")
            .attr("x", (d: any, i) => rScale(100 * 1.15) * Math.cos(angleSlice * i - Math.PI / 2))
            .attr("y", (d: any, i) => rScale(100 * 1.15) * Math.sin(angleSlice * i - Math.PI / 2))
            .text((d: any) => d.axis)
            .style("fill", "#A0A0C0");

        const radarLine = d3.lineRadial()
            .angle((d: any, i) => i * angleSlice)
            .radius((d: any) => rScale(d.value))
            .curve(d3.curveLinearClosed);

        const radarLineAvg = d3.lineRadial()
            .angle((d: any, i) => i * angleSlice)
            .radius((d: any) => rScale(d.avg))
            .curve(d3.curveLinearClosed);

        // Industry Avg (Muted Purple)
        svg.append("path")
            .datum(data)
            .attr("d", radarLineAvg as any)
            .style("fill", "#A78BFA")
            .style("fill-opacity", 0.1)
            .style("stroke", "#A78BFA")
            .style("stroke-width", 2);

        // User Coverage (Gold)
        const userPath = svg.append("path")
            .datum(data)
            .attr("d", radarLine as any)
            .style("fill", "#C9A84C")
            .style("fill-opacity", 0.3)
            .style("stroke", "#C9A84C")
            .style("stroke-width", 2);

        // Animate User Coverage
        const totalLength = (userPath.node() as SVGPathElement).getTotalLength();
        userPath
            .attr("stroke-dasharray", totalLength + " " + totalLength)
            .attr("stroke-dashoffset", totalLength)
            .transition()
            .duration(2000)
            .ease(d3.easeCircleOut)
            .attr("stroke-dashoffset", 0);

    }, [userCoverage]);

    if (!marketData) return <div className="p-8 text-center text-white">Loading Pulse...</div>;

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <h1 className="font-display text-4xl text-white font-bold mb-2">Market Pulse</h1>
                <p className="text-[var(--text-muted)]">Real-time algorithmic insights mapped across target industries.</p>
            </div>

            {/* Industry Tabs */}
            <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-hide">
                {INDUSTRIES.map((ind) => (
                    <button
                        key={ind.id}
                        onClick={() => setActiveTab(ind.id)}
                        className={`flex items-center gap-2 px-6 py-3 rounded-full border transition-all whitespace-nowrap
              ${activeTab === ind.id
                                ? "bg-[var(--gold)]/10 border-[var(--gold)] text-[var(--gold)] shadow-[0_0_15px_rgba(201,168,76,0.2)]"
                                : "bg-[var(--panel)] border-[var(--graphite)] text-[var(--text-muted)] hover:border-[var(--text-muted)]"}
            `}
                    >
                        <span>{ind.icon}</span>
                        <span className="font-bold text-sm">{ind.label}</span>
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Col: Trending Keywords */}
                <Card className="lg:col-span-2 flex flex-col items-center justify-center p-6">
                    <h3 className="w-full text-left font-display font-bold text-xl mb-4">Trending Keywords</h3>
                    <div ref={barChartRef} className="w-full" />
                </Card>

                {/* Right Col: Radar Coverage */}
                <Card className="flex flex-col items-center justify-center p-6">
                    <h3 className="w-full text-left font-display font-bold text-xl mb-4">Your Coverage</h3>
                    <svg ref={radarChartRef}></svg>
                    <div className="flex gap-4 mt-4 text-xs font-mono">
                        <div className="flex items-center gap-1"><div className="w-3 h-3 bg-[var(--gold)]/30 border border-[var(--gold)]"></div> You</div>
                        <div className="flex items-center gap-1"><div className="w-3 h-3 bg-purple-500/10 border border-purple-500"></div> Industry Avg</div>
                    </div>
                </Card>
            </div>

            {/* Gap Summary Progress */}
            <Card color="var(--gold)" className="p-6">
                <h3 className="font-display font-bold text-xl mb-2">Gap Summary</h3>
                <p className="text-sm text-[var(--text-muted)] mb-4">You have 3 of 5 top skills for {INDUSTRIES.find(x => x.id === activeTab)?.label}</p>
                <div className="w-full bg-[var(--graphite)] h-4 rounded-full overflow-hidden border border-[#2A2A4A]">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: "60%" }}
                        transition={{ duration: 1, ease: "easeOut" }}
                        className="h-full bg-gradient-to-r from-[var(--gold)] to-[var(--gold-light)]"
                    />
                </div>
            </Card>

            {/* Salary Signal Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {marketData.salary_signals.map((sig: any, idx: number) => (
                    <Card key={idx} className="border-t-[3px] border-t-purple-500">
                        <h4 className="font-bold text-white mb-1">{sig.title}</h4>
                        <p className="text-sm text-[var(--text-muted)]">{sig.desc}</p>
                    </Card>
                ))}
            </div>

        </div>
    );
}
