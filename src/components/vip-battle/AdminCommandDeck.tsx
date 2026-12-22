
      <div className="rounded-2xl border border-slate-800 bg-[#0d111a] p-4 space-y-2 text-xs">
        <div className="font-bold text-amber-300">Admin Audit Log</div>
        {auditLogs.length === 0 ? (
          <div className="text-slate-500">No admin actions logged in this session yet.</div>
        ) : (
          <div className="space-y-1.5 max-h-40 overflow-y-auto font-mono">
            {auditLogs.map((item) => (
              <div key={item.id} className="flex items-center justify-between rounded bg-[#141b29] px-3 py-1.5">
                <span><strong className="text-emerald-400">{item.action}</strong> · {item.detail}</span>
                <span className="text-slate-500">{item.at}</span>
              </div>
            ))}
          </div>
        )}
      </div>