#!/bin/bash
"/c/Program Files/Blender Foundation/Blender 4.1/blender.exe" -b --factory-startup -P "$(dirname "$0")/blend.py" -- "$@" 2>&1 | grep -E "^R |EXPORTED|Error|error|Traceback|line [0-9]+|blend.py" | grep -v Info
