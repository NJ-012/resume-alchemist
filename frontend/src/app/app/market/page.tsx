"use client";
import { useEffect, useRef, useState } from "react";
import * as d3 from "d3";
import { Card } from "@/components/ui/Card";
import { apiUrl } from "@/lib/api";

const INDUSTRIES = [
    { id: "full_stack", label: "Full Stack", icon: "💻" },
    { id: "data_science", label: "Data Science", icon: "📊" },
    { id: "cybersecurity", label: "Cybersecurity", icon: "🛡️" },
    { id: "ai_ml", label: "AI / ML", icon: "🤖" },
    { id: "ux_design", label: "UX Design", icon: "✨" },
    { id: "devops", label: "DevOps", icon: "⚙️" },
];

interface MarketState {
    industry: string;
    data?: any;
    error?: string;
}

export default function MarketPulsePage() {
    const [activeTab, setActiveTab] = useState(INDUSTRIES[0].id);
    const [marketState, setMarketState] = useState<MarketState | null>(null);

    const barChartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        const fetchMarketData = async () => {
            try {
                const res = await fetch(apiUrl(`/api/market/${activeTab}`));
                if (!res.ok) throw new Error("Market data is currently unavailable.");
                const data = await res.json();
                if (!cancelled) setMarketState({ industry: activeTab, data });
            } catch {
                if (!cancelled) setMarketState({ industry: activeTab, error: "Market data is currently unavailable." });
            }
        };
        void fetchMarketData();
        return () => { cancelled = true; };
    }, [activeTab]);

    const currentMarketState = marketState?.industry === activeTab ? marketState : null;
    const marketData = currentMarketState?.data;
    const marketError = currentMarketState?.error;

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

    if (marketError) return <div role="alert" className="p-8 text-center text-red-300">{marketError}</div>;
    if (!marketData) return <div className="p-8 text-center text-white">Loading Pulse...</div>;

    return (
        <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
            <div>
                <h1 className="font-display text-4xl text-white font-bold mb-2">Market Pulse</h1>
                <p className="text-[var(--text-muted)]">{marketData.data_notice}</p>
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

                <Card className="flex flex-col items-center justify-center p-6 text-center">
                    <h3 className="mb-4 w-full text-left font-display text-xl font-bold">Resume coverage</h3>
                    <p className="text-sm text-[var(--text-muted)]">Choose an analysis to view its JD match estimate and verified skill gaps.</p>
                </Card>
            </div>

            <Card color="var(--gold)" className="p-6">
                <h3 className="font-display font-bold text-xl mb-2">About this sample</h3>
                <p className="text-sm text-[var(--text-muted)]">These illustrative values are not measured from current job postings or salary surveys.</p>
            </Card>

            {/* Clearly labeled illustrative values, not salary signals. */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {marketData.sample_signals.map((sig: any, idx: number) => (
                    <Card key={idx} className="border-t-[3px] border-t-purple-500">
                        <h4 className="font-bold text-white mb-1">{sig.title}</h4>
                        <p className="text-sm text-[var(--text-muted)]">{sig.desc}</p>
                    </Card>
                ))}
            </div>

        </div>
    );
}
