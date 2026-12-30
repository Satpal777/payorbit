import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
export default function Forecast({
  data,
  money,
  select,
}: {
  data: { month: string; amount: number }[];
  money: (n: number) => string;
  select: (index: number) => void;
}) {
  return (
    <div className="forecast">
      <ResponsiveContainer width="100%" height={210}>
        <BarChart
          data={data}
          margin={{ top: 14, right: 0, left: 0, bottom: 0 }}
        >
          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={false}
            fontSize={11}
            interval="preserveStartEnd"
          />
          <YAxis hide />
          <Tooltip
            cursor={{ fill: "#f5f4ff" }}
            formatter={(value) => [money(Number(value)), "Recurring"]}
          />
          <Bar
            dataKey="amount"
            fill="#6455de"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
            onClick={(_, i) => select(i)}
            cursor="pointer"
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
