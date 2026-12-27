"""Plot the exact additional benchmark from the saved measured data."""
from pathlib import Path
import json
import matplotlib.pyplot as plt
from matplotlib.ticker import FuncFormatter
root=Path(__file__).resolve().parents[1]
data=json.loads((root/'benchmarks/prescribed-results.json').read_text())
rows=data['rows']
fig,axes=plt.subplots(2,3,figsize=(14,7.2),constrained_layout=True)
colors={'binary':'#087f76','linear':'#c56920'}
for col,boundary in enumerate(['1%','50%','99%']):
    group=[r for r in rows if r['boundary']==boundary]
    for row,metric in enumerate(['calls','elapsedMs']):
        ax=axes[row,col]
        for method in ['linear','binary']:
            complete=[r for r in group if r[method]['status']=='OPTIMAL']
            ax.plot([r['rangeSize'] for r in complete],[r[method][metric] for r in complete],
                    '-o',linewidth=2.3,markersize=5,color=colors[method],label=method.title())
        ax.set_xscale('log')
        ax.set_yscale('log')
        ax.set_xticks([1000,10000,100000,1000000],['1K','10K','100K','1M'])
        ax.grid(True,which='major',alpha=.25)
        ax.set_title(f'{boundary} boundary'+('' if row==0 else ' · search time'))
        if col==0: ax.set_ylabel('Feasibility checks' if row==0 else 'Mean elapsed time (ms)')
        if row==1: ax.set_xlabel('Search range size')
        ax.spines[['top','right']].set_visible(False)
        ax.set_facecolor('#f7faf9')
axes[0,0].legend(frameon=False,loc='best')
fig.suptitle('Prescribed benchmark · 50,000 entries · K = 2 · five-run means',fontsize=17,fontweight='bold')
fig.savefig(root/'benchmarks/prescribed-comparison.png',dpi=145,bbox_inches='tight',facecolor='white')
