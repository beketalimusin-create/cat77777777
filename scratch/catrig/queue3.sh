#!/bin/bash
cd /c/AgentStudio/scratch/catrig
until [ -f queue2_done.txt ]; do sleep 5; done
python paint_cats.py cats researcher desk > log_researcher2.txt 2>&1
echo DONE3 > queue3_done.txt
