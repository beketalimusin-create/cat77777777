#!/bin/bash
cd /c/AgentStudio/scratch/catrig
until [ -f queue3_done.txt ]; do sleep 5; done
python paint_cats.py cats writer acc > log_writer2.txt 2>&1
echo DONE4 > queue4_done.txt
