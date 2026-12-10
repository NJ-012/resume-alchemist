"use client";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as d3 from "d3";
import { Card } from "@/components/ui/Card";
import { ScoreRing } from "@/components/ui/ScoreRing";
import { GoldButton } from "@/components/ui/GoldButton";
import { useAuth } from "@/providers/AuthProvider";
import { apiFetch, errorMessage } from "@/lib/api";

export default function DashboardPage() {
    const { user, isLoaded, getToken } = useAuth();
    const [analyses, setAnalyses] = useState<any[]>([]);
    const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
    const [error, setError] = useState("");
    const loading = !isLoaded || Boolean(user && loadedUserId !== user.id);

    useEffect(() => {
        if (!user) return;
        let cancelled = false;
        const fetchAnalyses = async () => {
            try {
                const token = await getToken();
                const res = await apiFetch("/api/users/me/analyses", token);
                if (!res.ok) throw new Error(await errorMessage(res));
                const data = await res.json();
                if (!cancelled) setAnalyses(data.analyses || []);
            } catch (fetchError) {
                if (!cancelled) setError(fetchError instanceof Error ? fetchError.message : "Could not load analyses.");
            } finally {
                if (!cancelled) setLoadedUserId(user.id);
            }
        };
        fetchAnalyses();
        return () => { cancelled = true; };
    }, [user, getToken]);

    // Map to layout representation
    const mappedAnalyses = analyses.map(a => ({
        id: a.id,
        target: `${a.target_role || 'Role'} - ${a.target_company || 'Any'}`,
        date: new Date(a.created_at).toLocaleDateString(),
        score: a.scores?.match || 0,
        status: a.status === 'queued' ? 'Queued' : a.status === 'completed' ? 'Done' : a.status === 'error' ? 'Error' : 'Running'
    }));

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "Queued": return <span className="px-2 py-1 bg-gray-600/20 text-gray-400 text-xs rounded-full border border-gray-600/50">Queued</span>;
            case "Running": return <span className="px-2 py-1 bg-yellow-500/20 text-yellow-400 text-xs rounded-full border border-yellow-500/50 animate-pulse">Running</span>;
            case "Done": return <span className="px-2 py-1 bg-green-500/20 text-green-400 text-xs rounded-full border border-green-500/50">Done</span>;
            case "Error": return <span className="px-2 py-1 bg-red-500/20 text-red-400 text-xs rounded-full border border-red-500/50">Error</span>;
            default: return null;
        }
    };

    const chartRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Draw Line Chart
        if (!chartRef.current) return;

        const finished = mappedAnalyses.filter((a: any) => a.status === "Done");
        d3.select(chartRef.current).selectAll("*").remove();

        if (finished.length < 2) {
            // Show empty state natively in component below
            return;
        }

        // Sort chronological
        const sorted = [...finished].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        const margin = { top: 20, right: 30, bottom: 30, left: 40 };
        const width = chartRef.current.clientWidth - margin.left - margin.right;
        const height = 250 - margin.top - margin.bottom;

        const svg = d3.select(chartRef.current)
            .append("svg")
            .attr("width", width + margin.left + margin.right)
            .attr("height", height + margin.top + margin.bottom)
            .append("g")
            .attr("transform", `translate(${margin.left},${margin.top})`);

        const x = d3.scalePoint()
            .domain(sorted.map(d => d.date))
            .range([0, width])
            .padding(0.5);

        const y = d3.scaleLinear()
            .domain([0, 100])
            .range([height, 0]);

        svg.append("g")
            .attr("transform", `translate(0,${height})`)
            .call(d3.axisBottom(x).tickSize(0))
            .selectAll("text")
            .attr("fill", "#A0A0C0")
            .attr("font-family", "JetBrains Mono")
            .attr("font-size", "10px")
            .attr("dy", "1em");

        svg.select(".domain").attr("stroke", "#1E1E3A");

        svg.append("g")
            .call(d3.axisLeft(y).ticks(5).tickSize(-width))
            .selectAll("text")
            .attr("fill", "#A0A0C0")
            .attr("font-family", "JetBrains Mono")
            .attr("font-size", "10px");

        svg.select(".domain").remove();
        svg.selectAll(".tick line").attr("stroke", "#1E1E3A").attr("stroke-dasharray", "3,3");

        const line = d3.line<any>()
            .x(d => x(d.date) as number)
            .y(d => y(d.score))
            .curve(d3.curveMonotoneX);

        const path = svg.append("path")
            .datum(sorted)
            .attr("fill", "none")
            .attr("stroke", "#C9A84C")
            .attr("stroke-width", 2)
            .attr("d", line);

        const totalLength = (path.node() as SVGPathElement).getTotalLength();

        path
            .attr("stroke-dasharray", totalLength + " " + totalLength)
            .attr("stroke-dashoffset", totalLength)
            .transition()
            .duration(1500)
            .ease(d3.easeCubicOut)
            .attr("stroke-dashoffset", 0);

        // Tooltip
        const tooltip = d3.select(chartRef.current)
            .append("div")
            .style("opacity", 0)
            .attr("class", "absolute bg-[var(--panel)] border border-[var(--gold)] text-white text-xs p-2 rounded pointer-events-none transform -translate-x-1/2 -translate-y-full mt-[-10px]")
            .style("font-family", "DM Sans");

        // Dots
        svg.selectAll("myCircles")
            .data(sorted)
            .enter()
            .append("circle")
            .attr("fill", "#111128")
            .attr("stroke", "#C9A84C")
            .attr("stroke-width", 2)
            .attr("cx", d => x(d.date) as number)
            .attr("cy", d => y(d.score))
            .attr("r", 4)
            .style("opacity", 0)
            .on("mouseover", function (event, d) {
                d3.select(this).attr("r", 6).attr("fill", "#C9A84C");
                const [mx, my] = d3.pointer(event, chartRef.current);
                tooltip.transition().duration(200).style("opacity", 1);
                tooltip.html(`<strong>${d.score}% JD match estimate</strong><br/><span class="text-[var(--text-muted)]">${d.date}</span><br/><span class="text-xs truncate max-w-[150px] inline-block">${d.target}</span>`)
                    .style("left", (mx) + "px")
                    .style("top", (my) + "px");
            })
            .on("mouseleave", function () {
                d3.select(this).attr("r", 4).attr("fill", "#111128");
                tooltip.transition().duration(500).style("opacity", 0);
            })
            .transition()
            .delay((d, i) => i * (1500 / sorted.length))
            .duration(300)
            .style("opacity", 1);

    }, [mappedAnalyses]);

    if (loading) return <div className="p-8 text-center text-white">Loading alchemical records...</div>;

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h1 className="font-display text-4xl font-bold text-white">Welcome, {user?.fullName || 'Alchemist'}</h1>
                <Link href="/app/new">
                    <GoldButton>+ New Analysis</GoldButton>
                </Link>
            </div>

            {/* Stats Row */}
            {error && <p role="alert" className="text-red-400">{error}</p>}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card accentColor="var(--gold)">
                    <p className="text-[var(--text-muted)] text-sm mb-1 mt-2">Total Analyses</p>
                    <p className="text-3xl font-mono font-bold text-white">{mappedAnalyses.length}</p>
                </Card>
                <Card accentColor="var(--purple)">
                    <p className="text-[var(--text-muted)] text-sm mb-1 mt-2">Average JD Match Estimate</p>
                    <p className="text-3xl font-mono font-bold text-white">
                        {mappedAnalyses.length > 0 ? Math.round(mappedAnalyses.reduce((sum, a) => sum + a.score, 0) / mappedAnalyses.length) : 0}%
                    </p>
                </Card>
                <Card accentColor="var(--green)">
                    <p className="text-[var(--text-muted)] text-sm mb-1 mt-2">Roles Checked</p>
                    <p className="text-3xl font-mono font-bold text-white">{mappedAnalyses.length}</p>
                </Card>
                <Card accentColor="var(--cyan)">
                    <p className="text-[var(--text-muted)] text-sm mb-1 mt-2">Best Score</p>
                    <p className="text-3xl font-mono font-bold text-[var(--gold-light)]">
                        {mappedAnalyses.length > 0 ? Math.max(...mappedAnalyses.map(a => a.score)) : 0}%
                    </p>
                </Card>
            </div>

            {/* Performance History Chart */}
            <Card className="p-6">
                <h3 className="w-full text-left font-display font-bold text-xl mb-4 text-white">JD Match Estimate History</h3>
                <div className="relative w-full">
                    {mappedAnalyses.filter(a => a.status === 'Done').length < 2 ? (
                        <div className="flex flex-col items-center justify-center p-12 text-[var(--text-muted)] border border-dashed border-[var(--graphite)] rounded-[12px]">
                            <span className="text-2xl mb-2">📈</span>
                            <p className="text-sm">Complete at least 2 analyses to unlock historical tracking.</p>
                        </div>
                    ) : (
                        <div ref={chartRef} className="w-full h-[250px]" />
                    )}
                </div>
            </Card>

            {/* Analyses Grid */}
            <h2 className="font-display text-2xl font-bold text-white pt-4">Recent Transmutations</h2>

            {mappedAnalyses.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {mappedAnalyses.map((item) => (
                        <Card key={item.id} className="cursor-pointer hover:border-[var(--text-muted)] transition-colors">
                            <Link href={`/app/analyze/${item.id}`} className="block">
                                <div className="flex justify-between items-start mb-6">
                                    <div>
                                        <h3 className="font-semibold text-lg text-white mb-1 line-clamp-2">{item.target}</h3>
                                        <p className="text-sm text-[var(--text-muted)]">{item.date}</p>
                                    </div>
                                    <div>{getStatusBadge(item.status)}</div>
                                </div>
                                <div className="flex justify-center mt-4">
                                    <ScoreRing
                                        value={item.score}
                                        label="JD Match"
                                        color={item.status === 'Running' ? 'var(--text-muted)' : 'var(--gold)'}
                                    />
                                </div>
                            </Link>
                        </Card>
                    ))}
                </div>
            ) : (
                <div className="flex flex-col items-center justify-center p-16 bg-[var(--panel)] border border-[var(--graphite)] rounded-[16px] border-dashed">
                    <div className="text-5xl text-[var(--text-muted)] mb-4">✦</div>
                    <p className="text-[var(--text-muted)]">Run your first analysis to see your results here</p>
                </div>
            )}
        </div>
    );
}
