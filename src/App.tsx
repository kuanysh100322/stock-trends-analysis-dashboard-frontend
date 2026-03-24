import { useMemo, useState } from "react";
import Plot from "react-plotly.js";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";

type OhlcvRow = {
  Date: string;
  Open: number;
  High: number;
  Low: number;
  Close: number;
  Volume: number;
};

type OhlcvResponse = {
  ticker: string;
  data: OhlcvRow[];
};

type CompareResponse = {
  tickers: string[];
  dates: string[];
  series: Record<string, number[]>;
};

type MetricCardProps = {
  title: string;
  value: string;
};

type EmptyStateProps = {
  text: string;
};

export default function App() {
  const [ticker, setTicker] = useState("");
  const [period, setPeriod] = useState("1y");
  const [interval, setInterval] = useState("1d");
  const [compareTickers, setCompareTickers] = useState("");

  const [activeTab, setActiveTab] = useState("price");

  const [loading, setLoading] = useState(false);
  const [compareLoading, setCompareLoading] = useState(false);
  const [error, setError] = useState("");

  const [ohlcv, setOhlcv] = useState<OhlcvResponse | null>(null);
  const [compareData, setCompareData] = useState<CompareResponse | null>(null);

  async function loadOhlcv() {
    if (!ticker.trim()) {
      setError("Please enter a ticker.");
      return;
    }

    setLoading(true);
    setError("");
    setActiveTab("price");

    try {
      const url =
        `http://127.0.0.1:8000/ohlcv` +
        `?ticker=${encodeURIComponent(ticker.trim().toUpperCase())}` +
        `&period=${encodeURIComponent(period)}` +
        `&interval=${encodeURIComponent(interval)}`;

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Backend error: ${res.status}`);
      }

      const json = (await res.json()) as OhlcvResponse;
      setOhlcv(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setOhlcv(null);
    } finally {
      setLoading(false);
    }
  }

  async function loadCompare() {
    if (!ticker.trim()) {
      setError("Please enter a main ticker first.");
      return;
    }

    setCompareLoading(true);
    setError("");

    try {
      const cleaned = compareTickers
        .split(",")
        .map((t) => t.trim().toUpperCase())
        .filter(Boolean)
        .slice(0, 5);

      if (cleaned.length === 0) {
        throw new Error("Enter at least one compare ticker.");
      }

      const allTickers = [ticker.trim().toUpperCase(), ...cleaned]
        .filter((value, index, arr) => arr.indexOf(value) === index)
        .join(",");

      const url =
        `http://127.0.0.1:8000/compare` +
        `?tickers=${encodeURIComponent(allTickers)}` +
        `&period=${encodeURIComponent(period)}` +
        `&interval=${encodeURIComponent(interval)}`;

      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`Backend error: ${res.status}`);
      }

      const json = (await res.json()) as CompareResponse;
      setCompareData(json);
      setActiveTab("compare");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setCompareData(null);
    } finally {
      setCompareLoading(false);
    }
  }

  const metrics = useMemo(() => {
    if (!ohlcv?.data?.length) {
      return {
        lastClose: "-",
        periodReturn: "-",
        volatility: "-",
        rows: 0,
      };
    }

    const rows = ohlcv.data;
    const first = rows[0];
    const last = rows[rows.length - 1];

    const lastClose = `$${last.Close.toFixed(2)}`;
    const periodReturn = `${(((last.Close - first.Close) / first.Close) * 100).toFixed(2)}%`;

    const returns: number[] = [];
    for (let i = 1; i < rows.length; i += 1) {
      const prev = rows[i - 1].Close;
      const curr = rows[i].Close;
      returns.push((curr - prev) / prev);
    }

    const mean =
      returns.length > 0
        ? returns.reduce((sum, r) => sum + r, 0) / returns.length
        : 0;

    const variance =
      returns.length > 0
        ? returns.reduce((sum, r) => sum + (r - mean) ** 2, 0) / returns.length
        : 0;

    const volatility = `${(Math.sqrt(variance) * 100).toFixed(2)}%`;

    return {
      lastClose,
      periodReturn,
      volatility,
      rows: rows.length,
    };
  }, [ohlcv]);

  const candlestickData: any[] = ohlcv?.data?.length
    ? [
        {
          x: ohlcv.data.map((d) => d.Date),
          open: ohlcv.data.map((d) => d.Open),
          high: ohlcv.data.map((d) => d.High),
          low: ohlcv.data.map((d) => d.Low),
          close: ohlcv.data.map((d) => d.Close),
          type: "candlestick",
          name: ohlcv.ticker,
        },
      ]
    : [];

  const volumeData: any[] = ohlcv?.data?.length
    ? [
        {
          x: ohlcv.data.map((d) => d.Date),
          y: ohlcv.data.map((d) => d.Volume),
          type: "bar",
          name: "Volume",
          marker: {
            color: "#0ea5e9",
          },
        },
      ]
    : [];

  const comparePlotData: any[] = compareData
    ? compareData.tickers.map((tickerName) => ({
        x: compareData.dates,
        y: compareData.series[tickerName] ?? [],
        type: "scatter",
        mode: "lines",
        name: tickerName,
      }))
    : [];

  const priceLayout: any = {
    autosize: true,
    height: 500,
    paper_bgcolor: "#18181b",
    plot_bgcolor: "#18181b",
    font: { color: "#fafafa" },
    margin: { l: 40, r: 20, t: 30, b: 40 },
    xaxis: {
      title: { text: "Date" },
      rangeslider: { visible: false },
      gridcolor: "#3f3f46",
    },
    yaxis: {
      title: { text: "Price" },
      gridcolor: "#3f3f46",
    },
  };

  const volumeLayout: any = {
    autosize: true,
    height: 260,
    paper_bgcolor: "#18181b",
    plot_bgcolor: "#18181b",
    font: { color: "#fafafa" },
    margin: { l: 40, r: 20, t: 20, b: 40 },
    xaxis: {
      title: { text: "Date" },
      gridcolor: "#3f3f46",
    },
    yaxis: {
      title: { text: "Volume" },
      gridcolor: "#3f3f46",
    },
  };

  const compareLayout: any = {
    autosize: true,
    height: 520,
    paper_bgcolor: "#18181b",
    plot_bgcolor: "#18181b",
    font: { color: "#fafafa" },
    margin: { l: 40, r: 20, t: 20, b: 40 },
    xaxis: {
      title: { text: "Date" },
      gridcolor: "#3f3f46",
    },
    yaxis: {
      title: { text: "Normalized Price" },
      gridcolor: "#3f3f46",
    },
  };

  const plotConfig: any = { responsive: true };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-[1600px] p-6">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold tracking-tight text-white">
              Stock Trends Analysis Dashboard
            </h1>
            <p className="mt-2 text-sm text-zinc-400">
              React + FastAPI + Plotly prototype
            </p>
          </div>

          <Button
            onClick={loadOhlcv}
            disabled={loading}
            className="bg-zinc-800 text-white hover:bg-zinc-700"
          >
            {loading ? "Analyzing..." : "Analyze"}
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          <Card className="border-zinc-800 bg-zinc-900 text-zinc-100 shadow-sm">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-white">
                Controls
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Ticker</label>
                <Input
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value.toUpperCase())}
                  placeholder="AAPL"
                  className="border-zinc-700 bg-zinc-950 text-white placeholder:text-zinc-500"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Period</label>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
                >
                  <option value="1mo">1 Month</option>
                  <option value="3mo">3 Months</option>
                  <option value="6mo">6 Months</option>
                  <option value="1y">1 Year</option>
                  <option value="2y">2 Years</option>
                  <option value="5y">5 Years</option>
                  <option value="max">Max</option>
                </select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Interval</label>
                <select
                  value={interval}
                  onChange={(e) => setInterval(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none"
                >
                  <option value="1d">1 Day</option>
                  <option value="1wk">1 Week</option>
                  <option value="1mo">1 Month</option>
                  <option value="1h">1 Hour</option>
                </select>
              </div>

              <Separator className="bg-zinc-800" />

              <div className="space-y-2">
                <label className="text-sm font-medium text-zinc-300">Compare tickers</label>
                <Input
                  value={compareTickers}
                  onChange={(e) => setCompareTickers(e.target.value.toUpperCase())}
                  placeholder="MSFT,NVDA,SPY"
                  className="border-zinc-700 bg-zinc-950 text-white placeholder:text-zinc-500"
                />
                <p className="text-xs text-zinc-500">
                  Comma-separated, up to 5 extra tickers
                </p>
              </div>

              <div className="grid gap-2">
                <Button
                  onClick={loadOhlcv}
                  disabled={loading}
                  className="bg-white text-black hover:bg-zinc-200"
                >
                  {loading ? "Loading..." : "Load Price Data"}
                </Button>

                <Button
                  onClick={loadCompare}
                  disabled={compareLoading}
                  className="bg-zinc-800 text-white hover:bg-zinc-700"
                >
                  {compareLoading ? "Comparing..." : "Run Compare"}
                </Button>
              </div>

              {error && (
                <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                  {error}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <MetricCard title="Last Close" value={metrics.lastClose} />
              <MetricCard title="Period Return" value={metrics.periodReturn} />
              <MetricCard title="20d Volatility" value={metrics.volatility} />
              <MetricCard title="Rows" value={String(metrics.rows)} />
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2 bg-zinc-900 text-zinc-400">
                <TabsTrigger
                  value="price"
                  className="text-zinc-400 data-[state=active]:bg-zinc-800 data-[state=active]:text-white"
                >
                  Price + Volume
                </TabsTrigger>

                <TabsTrigger
                  value="compare"
                  className="text-zinc-400 data-[state=active]:bg-zinc-800 data-[state=active]:text-white"
                >
                  Compare
                </TabsTrigger>
              </TabsList>

              <TabsContent value="price" className="mt-4">
                <Card className="border-zinc-800 bg-zinc-900 text-zinc-100">
                  <CardHeader>
                    <CardTitle className="text-white">
                      {ohlcv ? `${ohlcv.ticker} Candlestick Chart` : "Price Chart"}
                    </CardTitle>
                  </CardHeader>

                  <CardContent>
                    {ohlcv?.data?.length ? (
                      <div className="space-y-6">
                        <Plot
                          data={candlestickData as any}
                          layout={priceLayout}
                          style={{ width: "100%" }}
                          config={plotConfig}
                        />

                        <Plot
                          data={volumeData as any}
                          layout={volumeLayout}
                          style={{ width: "100%" }}
                          config={plotConfig}
                        />
                      </div>
                    ) : (
                      <EmptyState text="Load a ticker to see the price and volume charts." />
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="compare" className="mt-4">
                <Card className="border-zinc-800 bg-zinc-900 text-zinc-100">
                  <CardHeader>
                    <CardTitle className="text-white">Compare Tickers</CardTitle>
                  </CardHeader>

                  <CardContent>
                    {compareData?.tickers?.length ? (
                      <Plot
                        data={comparePlotData as any}
                        layout={compareLayout}
                        style={{ width: "100%" }}
                        config={plotConfig}
                      />
                    ) : (
                      <EmptyState text="Run compare to see multiple tickers on one chart." />
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ title, value }: MetricCardProps) {
  return (
    <Card className="border-zinc-800 bg-zinc-900 text-zinc-100 shadow-sm">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-zinc-400">
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-4xl font-bold tracking-tight text-white">
          {value}
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyState({ text }: EmptyStateProps) {
  return (
    <div className="flex h-[280px] items-center justify-center rounded-lg border border-dashed border-zinc-700 text-zinc-400">
      {text}
    </div>
  );
}