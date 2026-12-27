"""Optional end-to-end browser QA, screenshots and silent demo recording.
Requires Python Playwright, Chromium, ffmpeg; start the local app first.
Usage: python scripts/demo.py http://localhost:3000
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess,sys,os
from playwright.sync_api import sync_playwright,expect

base=sys.argv[1] if len(sys.argv)>1 else "http://localhost:3000"
docs=Path("docs");docs.mkdir(exist_ok=True)
with TemporaryDirectory() as tmp, sync_playwright() as pw:
 browser=pw.chromium.launch(**({"executable_path":os.environ["CHROME_PATH"]} if os.environ.get("CHROME_PATH") else {}))
 ctx=browser.new_context(viewport={"width":1280,"height":900},record_video_dir=tmp,record_video_size={"width":1280,"height":900},accept_downloads=True)
 page=ctx.new_page()
 errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
 page.goto(base)
 expect(page.locator("#spacing")).to_have_text("9 km")
 page.screenshot(path=str(docs/"planner.png"),full_page=True)
 page.wait_for_timeout(2000)
 page.get_by_label("Sensors to install").fill("5")
 page.get_by_role("button",name="Optimise placement").click()
 expect(page.locator("#spacing")).to_have_text("4 km")
 page.wait_for_timeout(1800)
 # CSV import and result export are tested against actual browser controls.
 page.locator("#upload").set_input_files("public/sample.csv")
 expect(page.locator("#positions")).to_have_value("0, 2, 5, 9, 14, 20")
 page.get_by_label("Sensors to install").fill("3")
 page.get_by_role("button",name="Optimise placement").click()
 expect(page.locator("#spacing")).to_have_text("9 km")
 with page.expect_download() as d: page.get_by_role("button",name="Export CSV",exact=True).click()
 assert d.value.suggested_filename=="thresholdfit-placement.csv"
 page.wait_for_timeout(1000)
 page.get_by_role("button",name="Benchmarks",exact=True).click()
 expect(page.locator("#benchTable tr")).to_have_count(24)
 page.screenshot(path=str(docs/"benchmarks.png"),full_page=True)
 page.wait_for_timeout(1800)
 page.get_by_role("button",name="99%",exact=True).click()
 page.wait_for_timeout(1800)
 page.locator("#benchTable").evaluate("(el)=>el.parentElement.scrollTop=el.parentElement.scrollHeight")
 page.wait_for_timeout(1600)
 page.get_by_role("button",name="Placement planner",exact=True).click()
 page.locator("#positions").fill("0, 2, 2, 20")
 page.get_by_role("button",name="Optimise placement").click()
 expect(page.locator("#error")).to_contain_text("distinct")
 page.wait_for_timeout(800)
 page.get_by_role("button",name="Reset example").click()
 expect(page.locator("#spacing")).to_have_text("9 km")
 page.wait_for_timeout(1200)
 video=page.video
 ctx.close()
 subprocess.run(["ffmpeg","-y","-loglevel","error","-i",video.path(),"-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart",str(docs/"demo.mp4")],check=True)
 mobile=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,device_scale_factor=1)
 mobile.goto(base)
 expect(mobile.locator("#spacing")).to_have_text("9 km")
 assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth")
 mobile.screenshot(path=str(docs/"mobile.png"),full_page=True)
 mobile.get_by_role("button",name="Benchmarks",exact=True).click()
 expect(mobile.locator("#benchTable tr")).to_have_count(24)
 assert mobile.evaluate("document.documentElement.scrollWidth <= innerWidth")
 assert not errors,errors
 browser.close()
print("Browser QA passed: default result, changed K, CSV upload/export, benchmark charts, validation, mobile layout, recording.")
