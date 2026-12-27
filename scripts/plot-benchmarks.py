"""Render measured benchmark charts (optional: pip install matplotlib)."""
import json
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter

data=json.loads(Path("benchmarks/results.json").read_text())
fig,axes=plt.subplots(2,3,figsize=(13,7),constrained_layout=True)
for col,case in enumerate(["1%","50%","99%"]):
 rows=[r for r in data["rows"] if r["case"]==case]
 for row,metric,label in [(0,"calls","Feasibility evaluations"),(1,"elapsedMs","Measured search time (ms)")]:
  ax=axes[row,col]
  for method,color in [("linear","#d97706"),("binary","#087f76")]:
   completed=[r for r in rows if r[method]["status"]=="OPTIMAL"]
   capped=[r for r in rows if r[method]["status"]=="CAPPED"]
   ax.plot([r["rangeSize"] for r in completed],[r[method][metric] for r in completed],"o-",color=color,label=method.capitalize())
   if capped:
    ax.scatter([r["rangeSize"] for r in capped],[r[method][metric] for r in capped],marker="x",s=75,color=color,label="Linear (capped attempt)")
  ax.set(xscale="log",yscale="log",xlabel="Search interval size",ylabel=label,title=f"Boundary at {case}" if row==0 else None)
  ax.grid(True,which="both",alpha=.2)
  ax.xaxis.set_major_formatter(FuncFormatter(lambda x,_:f"{x:,.0f}"))
  if row==0 and col==0: ax.legend(fontsize=8)
  if row==0 and col==2: ax.legend(fontsize=8)
fig.suptitle("ThresholdFit | 50,000 candidate positions · 5-run averages\n× capped linear attempt (not a completed solve)",fontsize=15,fontweight="bold")
fig.savefig("benchmarks/comparison.png",dpi=160)
