export interface BarDatum {
  label: string;
  value: number;
  color: string;
}

export interface AreaDatum {
  label: string;
  value: number;
}

export function BarChart({
  data,
  suffix = '',
}: {
  data: BarDatum[];
  suffix?: string;
}) {
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label} className="flex items-center gap-3">
          <span className="w-36 shrink-0 truncate text-xs font-medium text-gray-600">
            {d.label}
          </span>

          <div className="h-6 flex-1 overflow-hidden rounded-sm bg-gray-100">
            <div
              className="flex h-full items-center justify-end rounded-sm px-2 text-[11px] font-semibold text-white transition-all duration-700"
              style={{
                width: `${Math.max((d.value / max) * 100, d.value > 0 ? 12 : 0)}%`,
                backgroundColor: d.color,
              }}
            >
              {d.value}
              {suffix}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function AreaChart({
  data,
}: {
  data: AreaDatum[];
}) {
  const W = 720;
  const H = 220;
  const PAD_B = 28;
  const PAD_T = 12;
  const PAD_L = 8;
  const PAD_R = 8;

  const maxV = Math.max(...data.map((d) => d.value), 1);

  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_B - PAD_T;

  const stepX = data.length > 1 ? plotW / (data.length - 1) : 0;

  const y = (value: number) =>
    PAD_T + (1 - value / maxV) * plotH;

  const points = data.map((point, index) => ({
    x: PAD_L + index * stepX,
    y: y(point.value),
    ...point,
  }));

  const line = points
    .map((point, index) =>
      `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`,
    )
    .join(' ');

  const area =
    points.length > 0
      ? `${line} L${points[points.length - 1].x},${H - PAD_B} L${points[0].x},${H - PAD_B} Z`
      : '';

  return (
    <div>
      {data.length === 0 ? (
        <div className="flex h-52 items-center justify-center text-sm text-gray-400">
          No request trend data available.
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full"
          role="img"
          aria-label="Live requests received over the last 14 days"
        >
          <defs>
            <linearGradient
              id="areaFill"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop
                offset="0%"
                stopColor="#3B6CF6"
                stopOpacity="0.22"
              />

              <stop
                offset="100%"
                stopColor="#3B6CF6"
                stopOpacity="0"
              />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <line
              key={t}
              x1={PAD_L}
              x2={W - PAD_R}
              y1={PAD_T + t * plotH}
              y2={PAD_T + t * plotH}
              stroke="#E5E7EB"
              strokeDasharray="4 4"
            />
          ))}

          {/* Area */}
          {points.length > 1 && (
            <path d={area} fill="url(#areaFill)" />
          )}

          {/* Main trend line */}
          {points.length > 1 && (
            <path
              d={line}
              fill="none"
              stroke="#3B6CF6"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data points */}
          {points.map((point, index) => (
            <circle
              key={`${point.label}-${index}`}
              cx={point.x}
              cy={point.y}
              r={index === points.length - 1 ? 4 : 2.5}
              fill="#3B6CF6"
              stroke="#fff"
              strokeWidth="2"
            >
              <title>
                {point.label}: {point.value} requests
              </title>
            </circle>
          ))}

          {/* Date labels */}
          {points.map((point, index) =>
            index % 2 === 0 || index === points.length - 1 ? (
              <text
                key={`label-${point.label}-${index}`}
                x={point.x}
                y={H - 8}
                textAnchor="middle"
                fontSize="11"
                fill="#9CA3AF"
              >
                {point.label}
              </text>
            ) : null,
          )}
        </svg>
      )}

      {/* Legend */}
      <div className="mt-2 flex items-center gap-6 pl-1 text-xs text-gray-500">
        <span className="flex items-center gap-2">
          <span className="h-1 w-5 rounded-full bg-brand-500" />
          Requests received
        </span>
      </div>
    </div>
  );
}